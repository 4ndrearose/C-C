import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Eye,
  Gavel,
  Package,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  createOwnedItem,
  getCatalogItem,
  getItemSellValue,
  RARITY_META,
  rollFromRates,
} from '../game/itemEngine';
import { CatalogItem, OwnedItem, Rarity } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { requestAuctionBanter } from '../game/api';
import { CharacterId, CharacterPortrait } from './CharacterPortraits';
import { ItemIllustration } from './ItemIllustration';
import { ConfettiBurst } from './ConfettiBurst';

interface StorageAuctionViewProps {
  coins: number;
  coinMultiplier: number;
  extraPeekCount?: number;
  discoveredSet: Set<string>;
  onWinUnit: (winningBid: number, wonItems: OwnedItem[]) => void;
  onEnterAuction: () => void;
  onInspectItem: (item: OwnedItem) => void;
  onSellItem: (instanceId: string) => void;
}

interface StorageUnitOffer {
  id: string;
  unitNumber: string;
  facilityName: string;
  tier: 'suburban' | 'estate' | 'collector';
  tierLabel: string;
  startBid: number;
  rumor: string;
  items: CatalogItem[];
  revealedSilhouetteIndices: number[]; // indices visible as silhouettes inside locker
  trueBaseTotal: number;
}

interface RivalBidder {
  id: 'barnaby' | 'margo' | 'sid';
  name: string;
  title: string;
  character: CharacterId;
  maxBid: number;
  aggression: number; // 0..1
  nerve: number; // 0..1 (affected by player Power Bids)
  folded: boolean;
  quote: string;
  mood: 'neutral' | 'excited' | 'grumpy' | 'sold';
  lastBidAt: number;
}

const FACILITY_NAMES = {
  suburban: ['Maple St. Mini-Storage', 'Pinecone Self-Storage', 'Sunnyvale Lockers'],
  estate: ['Cloverdale Estate Vaults', 'Oakridge Manor Storage', 'Cedar Crest Bays'],
  collector: ['Grand Harbor Curio Vault', 'Regency Antique Lockup', 'Crown Jewel Storage'],
};

const DEFAULT_RUMORS = {
  suburban: 'Left behind by a vintage thrift hunter. Smells faintly of cedar and denim jackets.',
  estate: 'Former boutique stylist retired to the coast. Heavy wardrobe trunks visible in the back.',
  collector: 'Unclaimed for three years! Facility manager swears couture gold glinted under the tarp.',
};

function generateStorageUnit(
  tier: 'suburban' | 'estate' | 'collector',
  extraPeekCount = 0
): StorageUnitOffer {
  const unitNum =
    tier === 'suburban'
      ? `#${100 + Math.floor(Math.random() * 90)}`
      : tier === 'estate'
        ? `#${200 + Math.floor(Math.random() * 90)}`
        : `#${400 + Math.floor(Math.random() * 90)}`;

  const facilities = FACILITY_NAMES[tier];
  const facilityName = facilities[Math.floor(Math.random() * facilities.length)];

  const itemCount =
    tier === 'suburban'
      ? 3 + Math.floor(Math.random() * 2) // 3-4
      : tier === 'estate'
        ? 4 + Math.floor(Math.random() * 2) // 4-5
        : 5 + Math.floor(Math.random() * 2); // 5-6

  const rates: Record<Rarity, number> =
    tier === 'suburban'
      ? { common: 0.45, uncommon: 0.34, rare: 0.15, epic: 0.05, mythic: 0.01 }
      : tier === 'estate'
        ? { common: 0.18, uncommon: 0.32, rare: 0.30, epic: 0.15, mythic: 0.05 }
        : { common: 0.05, uncommon: 0.18, rare: 0.35, epic: 0.28, mythic: 0.14 };

  const items: CatalogItem[] = [];
  for (let i = 0; i < itemCount; i++) {
    items.push(rollFromRates(rates));
  }

  // Guarantee at least one exciting item in Collector lockup
  if (tier === 'collector' && !items.some((x) => x.rarity === 'epic' || x.rarity === 'mythic')) {
    items[items.length - 1] = rollFromRates({ common: 0, uncommon: 0, rare: 0, epic: 0.72, mythic: 0.28 });
  }

  const trueBaseTotal = items.reduce((sum, it) => sum + it.baseValue, 0);
  const startBid = tier === 'suburban' ? 40 : tier === 'estate' ? 115 : 240;

  // Reveal 2 silhouettes inside the locker + any Eyewear / Flashlight Peek bonus
  const indices = items.map((_, idx) => idx).sort(() => Math.random() - 0.5);
  const peekTotal = Math.min(items.length, 2 + Math.max(0, extraPeekCount));
  const revealedSilhouetteIndices = indices.slice(0, peekTotal);

  return {
    id: `unit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    unitNumber: unitNum,
    facilityName,
    tier,
    tierLabel:
      tier === 'suburban'
        ? 'Suburban Locker'
        : tier === 'estate'
          ? 'Estate Vault'
          : 'Collector Lockup',
    startBid,
    rumor: DEFAULT_RUMORS[tier],
    items,
    revealedSilhouetteIndices,
    trueBaseTotal,
  };
}

function buildRivalsForUnit(unit: StorageUnitOffer): RivalBidder[] {
  const est = unit.trueBaseTotal;
  const hasHighRarity = unit.items.some((i) => i.rarity === 'epic' || i.rarity === 'mythic');
  const hasRetro = unit.items.some(
    (i) => i.category === 'hat' || i.category === 'shoes' || i.category === 'bag'
  );

  // Realistic fuzzy valuation per rival so players can outsmart or out-nerve them!
  const barnabyMax = Math.max(
    unit.startBid + 45,
    Math.round(est * (0.72 + Math.random() * 0.42))
  );
  const margoMax = Math.max(
    unit.startBid + 35,
    Math.round(est * ((hasHighRarity ? 0.88 : 0.6) + Math.random() * 0.32))
  );
  const sidMax = Math.max(
    unit.startBid + 25,
    Math.round(est * ((hasRetro ? 0.78 : 0.52) + Math.random() * 0.28))
  );

  return [
    {
      id: 'barnaby',
      name: 'Big Barn',
      title: 'Aggressive Flipper',
      character: 'barnaby',
      maxBid: barnabyMax,
      aggression: 0.78,
      nerve: 0.8,
      folded: false,
      quote: "Looks packed to the ceiling! I'm ready to deal.",
      mood: 'neutral',
      lastBidAt: 0,
    },
    {
      id: 'margo',
      name: 'Madame Margo',
      title: 'Estate Dealer',
      character: 'margo',
      maxBid: margoMax,
      aggression: hasHighRarity ? 0.85 : 0.45,
      nerve: 0.9,
      folded: false,
      quote: 'Let me inspect the craftsmanship through my opera glasses...',
      mood: 'neutral',
      lastBidAt: 0,
    },
    {
      id: 'sid',
      name: 'Skater Sid',
      title: '90s Bargain Hunter',
      character: 'sid',
      maxBid: sidMax,
      aggression: hasRetro ? 0.7 : 0.5,
      nerve: 0.48,
      folded: false,
      quote: 'If there are 90s sneakers or a bucket hat in there, it is mine!',
      mood: 'neutral',
      lastBidAt: 0,
    },
  ];
}

const BID_QUIPS: Record<'barnaby' | 'margo' | 'sid', string[]> = {
  barnaby: [
    'YUUUP! Put my paddle down for that!',
    'That crate screams easy flip money!',
    'Too slow, rookie—this bay is mine!',
    'I smell vintage brass in the back!',
  ],
  margo: [
    'How charming. I shall raise the stakes.',
    'A true collector recognizes provenance.',
    'Please, step aside for serious buyers.',
    'I spotted a glint of gold leaf—my bid!',
  ],
  sid: [
    'Yo, put me in! That silhouette looks radical!',
    'Still a steal at this price!',
    'Wait up, I got lunch money left!',
    'I am totally feeling lucky on this locker!',
  ],
};

const FOLD_QUIPS: Record<'barnaby' | 'margo' | 'sid', string[]> = {
  barnaby: ['Whoa, way past my margin! I am out.', 'Enjoy overpaying, pal—I fold!'],
  margo: ['Dreadfully overpriced. I withdraw.', 'Not worth my parlor space. Good day.'],
  sid: ['Oof, too rich for my skateboard fund!', 'Big bid! Nope, I am bouncing!'],
};

export const StorageAuctionView: React.FC<StorageAuctionViewProps> = ({
  coins,
  coinMultiplier,
  extraPeekCount = 0,
  discoveredSet,
  onWinUnit,
  onEnterAuction,
  onInspectItem,
  onSellItem,
}) => {
  const [lineup, setLineup] = useState<StorageUnitOffer[]>(() => [
    generateStorageUnit('suburban', extraPeekCount),
    generateStorageUnit('estate', extraPeekCount),
    generateStorageUnit('collector', extraPeekCount),
  ]);

  const [phase, setPhase] = useState<'LOBBY' | 'BIDDING' | 'UNPACKING' | 'OUTBID'>('LOBBY');
  const [activeUnit, setActiveUnit] = useState<StorageUnitOffer | null>(null);
  const [shutterOpen, setShutterOpen] = useState(false);

  // Live bidding state
  const [rivals, setRivals] = useState<RivalBidder[]>([]);
  const [currentBid, setCurrentBid] = useState(0);
  const [highestBidder, setHighestBidder] = useState<'none' | 'player' | 'barnaby' | 'margo' | 'sid'>('none');
  const [countdownMs, setCountdownMs] = useState(5500);
  const [bidLog, setBidLog] = useState<string[]>([]);
  const [gavelSlammed, setGavelSlammed] = useState(false);

  // Unpacking state
  const [wonOwnedItems, setWonOwnedItems] = useState<OwnedItem[]>([]);
  const [unpackedIndices, setUnpackedIndices] = useState<Set<number>>(new Set());
  const [soldInHaul, setSoldInHaul] = useState<Set<string>>(new Set());
  const [finalPaid, setFinalPaid] = useState(0);

  // Refs for clean timers
  const rivalsRef = useRef(rivals);
  rivalsRef.current = rivals;
  const currentBidRef = useRef(currentBid);
  currentBidRef.current = currentBid;
  const highestBidderRef = useRef(highestBidder);
  highestBidderRef.current = highestBidder;

  const refreshLineup = () => {
    soundEngine.playClick();
    setLineup([
      generateStorageUnit('suburban', extraPeekCount),
      generateStorageUnit('estate', extraPeekCount),
      generateStorageUnit('collector', extraPeekCount),
    ]);
  };

  const enterUnitAuction = (unit: StorageUnitOffer) => {
    soundEngine.playRollUp();
    onEnterAuction();
    // Apply current extraPeekCount dynamically in case player upgraded gear or equipped Eyewear!
    const targetPeek = Math.min(unit.items.length, 2 + Math.max(0, extraPeekCount));
    let enhancedUnit = unit;
    if (unit.revealedSilhouetteIndices.length < targetPeek) {
      const hidden = unit.items
        .map((_, idx) => idx)
        .filter((idx) => !unit.revealedSilhouetteIndices.includes(idx));
      const extra = hidden.slice(0, targetPeek - unit.revealedSilhouetteIndices.length);
      enhancedUnit = {
        ...unit,
        revealedSilhouetteIndices: [...unit.revealedSilhouetteIndices, ...extra],
      };
    }
    const initialRivals = buildRivalsForUnit(enhancedUnit);
    setActiveUnit(enhancedUnit);
    setRivals(initialRivals);
    setCurrentBid(enhancedUnit.startBid);
    setHighestBidder('none');
    setCountdownMs(5500);
    setBidLog([`Auction opened for ${enhancedUnit.unitNumber} at ${enhancedUnit.startBid} coins!`]);
    setShutterOpen(false);
    setGavelSlammed(false);
    setWonOwnedItems([]);
    setUnpackedIndices(new Set());
    setSoldInHaul(new Set());
    setPhase('BIDDING');

    // Trigger roll-up shutter animation right after mount
    window.setTimeout(() => setShutterOpen(true), 80);

    // Non-blocking Gemini banter enhancement
    const hintedCats = Array.from(
      new Set(unit.revealedSilhouetteIndices.map((idx) => CATEGORY_LABELS[unit.items[idx].category]))
    );
    requestAuctionBanter(
      `${unit.unitNumber} (${unit.facilityName})`,
      unit.items.length,
      hintedCats
    ).then((banter) => {
      if (!banter) return;
      setActiveUnit((prev) => (prev && prev.id === unit.id ? { ...prev, rumor: banter.rumor } : prev));
      setRivals((prev) =>
        prev.map((r) => {
          if (r.lastBidAt > 0 || r.folded) return r;
          const line = banter[r.id];
          return line ? { ...r, quote: line } : r;
        })
      );
    });
  };

  // Resolve auction when timer hits 0 or player passes
  const finalizeAuction = (forcedPass = false) => {
    if (!activeUnit || phase !== 'BIDDING') return;
    soundEngine.playGavel();
    setGavelSlammed(true);

    const winner = forcedPass
      ? highestBidderRef.current === 'player' || highestBidderRef.current === 'none'
        ? rivalsRef.current.find((r) => !r.folded)?.id || 'barnaby'
        : highestBidderRef.current
      : highestBidderRef.current;

    const finalBidAmount = currentBidRef.current;

    window.setTimeout(() => {
      if (!forcedPass && winner === 'player') {
        const created = activeUnit.items.map((cat) =>
          createOwnedItem(cat.catalogId, `Storage ${activeUnit.unitNumber}`)
        );
        setWonOwnedItems(created);
        setFinalPaid(finalBidAmount);
        onWinUnit(finalBidAmount, created);
        setPhase('UNPACKING');
      } else {
        setHighestBidder(winner === 'none' ? 'barnaby' : winner);
        setPhase('OUTBID');
      }
      // Replace that unit in the lobby lineup so a fresh locker awaits
      setLineup((prev) =>
        prev.map((u) => (u.id === activeUnit.id ? generateStorageUnit(u.tier, extraPeekCount) : u))
      );
    }, 650);
  };

  // Countdown tick loop during BIDDING
  useEffect(() => {
    if (phase !== 'BIDDING' || gavelSlammed) return;
    const interval = window.setInterval(() => {
      setCountdownMs((prev) => {
        if (prev <= 100) {
          window.clearInterval(interval);
          finalizeAuction(false);
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, gavelSlammed, activeUnit?.id]);

  // AI Rival Bidding Brain loop
  useEffect(() => {
    if (phase !== 'BIDDING' || gavelSlammed || !activeUnit) return;

    const aiInterval = window.setInterval(() => {
      const curBid = currentBidRef.current;
      const leader = highestBidderRef.current;
      const list = rivalsRef.current;

      // Eligible rivals who haven't folded and aren't currently winning
      const candidates = list.filter((r) => !r.folded && r.id !== leader);
      if (candidates.length === 0) return;

      // Check who is willing to beat curBid
      const willing = candidates.filter((r) => {
        const minNext = leader === 'none' ? curBid : curBid + 15;
        return r.maxBid >= minNext;
      });

      // Mark priced-out rivals as folded with a quip
      const pricedOut = candidates.filter((r) => !willing.includes(r));
      if (pricedOut.length > 0 && leader !== 'none') {
        setRivals((prev) =>
          prev.map((r) => {
            if (pricedOut.some((p) => p.id === r.id) && !r.folded) {
              const lines = FOLD_QUIPS[r.id];
              return {
                ...r,
                folded: true,
                mood: 'grumpy',
                quote: lines[Math.floor(Math.random() * lines.length)],
              };
            }
            return r;
          })
        );
      }

      if (willing.length === 0) return;

      // Pick a rival based on aggression + timing
      const chosen = willing[Math.floor(Math.random() * willing.length)];
      const actChance = leader === 'none' ? 0.65 : chosen.aggression * 0.72;
      if (Math.random() > actChance) return;

      const increment =
        leader === 'none'
          ? 0
          : chosen.id === 'margo'
            ? 25 + Math.floor(Math.random() * 3) * 10
            : chosen.id === 'barnaby'
              ? 20 + Math.floor(Math.random() * 3) * 10
              : 15;

      const nextBid = Math.min(chosen.maxBid, curBid + increment);
      if (leader !== 'none' && nextBid <= curBid) return;

      const rivalIdx = chosen.id === 'barnaby' ? 0 : chosen.id === 'margo' ? 1 : 2;
      soundEngine.playBid(false, rivalIdx);

      const quips = BID_QUIPS[chosen.id];
      const chosenQuip = quips[Math.floor(Math.random() * quips.length)];

      setCurrentBid(nextBid);
      setHighestBidder(chosen.id);
      setCountdownMs(4800);
      setBidLog((prev) => [`${chosen.name} bids ${nextBid}c!`, ...prev].slice(0, 6));
      setRivals((prev) =>
        prev.map((r) =>
          r.id === chosen.id
            ? { ...r, quote: chosenQuip, mood: 'excited', lastBidAt: Date.now() }
            : r.folded
              ? r
              : { ...r, mood: 'neutral' }
        )
      );
    }, 1050);

    return () => window.clearInterval(aiInterval);
  }, [phase, gavelSlammed, activeUnit]);

  const handlePlayerBid = (increment: number, isPowerBid = false) => {
    if (phase !== 'BIDDING' || gavelSlammed) return;
    const targetBid = highestBidder === 'none' ? currentBid : currentBid + increment;
    if (targetBid > coins) return;
    if (highestBidder === 'player') return;

    soundEngine.playBid(true);
    setCurrentBid(targetBid);
    setHighestBidder('player');
    setCountdownMs(4600);
    setBidLog((prev) => [
      isPowerBid ? `YOU drop a POWER BID of ${targetBid}c!` : `You bid ${targetBid}c!`,
      ...prev,
    ].slice(0, 6));

    // Power bids rattle low-nerve rivals and trim their max ceiling slightly
    if (isPowerBid) {
      setRivals((prev) =>
        prev.map((r) => {
          if (r.folded) return r;
          const spooked = Math.random() > r.nerve;
          if (spooked) {
            const lines = FOLD_QUIPS[r.id];
            return {
              ...r,
              folded: true,
              mood: 'grumpy',
              quote: lines[Math.floor(Math.random() * lines.length)],
            };
          }
          return {
            ...r,
            maxBid: Math.round(r.maxBid * 0.92),
            mood: 'grumpy',
            quote: 'Whoa, bold jump! Let me think...',
          };
        })
      );
    }
  };

  const unpackCrate = (index: number) => {
    if (unpackedIndices.has(index)) return;
    const item = wonOwnedItems[index];
    if (!item) return;
    const cat = getCatalogItem(item.catalogId);
    soundEngine.playReveal(cat.rarity);
    setUnpackedIndices((prev) => new Set(prev).add(index));
  };

  const unpackAllCrates = () => {
    const all = new Set<number>();
    let bestRarity: Rarity = 'common';
    const order: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'mythic'];
    wonOwnedItems.forEach((it, idx) => {
      all.add(idx);
      const r = getCatalogItem(it.catalogId).rarity;
      if (order.indexOf(r) > order.indexOf(bestRarity)) bestRarity = r;
    });
    soundEngine.playReveal(bestRarity);
    setUnpackedIndices(all);
  };

  const totalHaulValue = useMemo(() => {
    return wonOwnedItems.reduce((sum, it) => sum + getItemSellValue(it, coinMultiplier), 0);
  }, [wonOwnedItems, coinMultiplier]);

  const netProfit = totalHaulValue - finalPaid;

  // Cadence label
  const cadenceLabel = gavelSlammed
    ? 'SOLD!'
    : countdownMs > 3000
      ? 'Bidding Open'
      : countdownMs > 1500
        ? 'Going Once...'
        : 'Going Twice!';

  const highestBidderName =
    highestBidder === 'player'
      ? 'You'
      : highestBidder === 'none'
        ? 'Opening Bid'
        : rivals.find((r) => r.id === highestBidder)?.name ?? 'Rival';

  // ---------------- LOBBY VIEW ----------------
  if (phase === 'LOBBY') {
    return (
      <div className="space-y-7">
        <section className="cartoon-card bg-gradient-to-r from-[#EEF2FF] via-[#FFFDF8] to-[#FEF3C7] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-ink)]">
                Storage Unit Auctions
              </h1>
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                Peek inside · Outbid 3 AI rivals · Unpack the haul
              </p>
            </div>
            <button
              type="button"
              onClick={refreshLineup}
              className="cartoon-btn flex items-center gap-2 rounded-xl bg-[var(--bg-card)] px-4 py-2.5 text-sm font-bold text-[var(--text-ink)] hover:bg-[var(--bg-panel)] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Fresh Units</span>
            </button>
          </div>
        </section>

        {/* Meet the 3 Rivals strip */}
        <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            {
              char: 'barnaby' as CharacterId,
              name: 'Big Barn',
              style: 'Bids fast & loud on packed lockers. Hard to rattle early.',
            },
            {
              char: 'margo' as CharacterId,
              name: 'Madame Margo',
              style: 'Snipes late when she spots Epic or Mythic glints inside.',
            },
            {
              char: 'sid' as CharacterId,
              name: 'Skater Sid',
              style: 'Hunts 90s sneakers, bags & hats. Folded easily by Power Bids.',
            },
          ].map((r) => (
            <div key={r.name} className="cartoon-card-sm flex items-center gap-3 p-3.5">
              <CharacterPortrait character={r.char} size={52} />
              <div className="min-w-0">
                <h2 className="font-display text-base font-extrabold text-[var(--text-ink)]">{r.name}</h2>
                <p className="text-xs text-[var(--text-muted)] leading-snug">{r.style}</p>
              </div>
            </div>
          ))}
        </section>

        {/* 3 Storage Units */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {lineup.map((unit) => {
            const canEnter = coins >= unit.startBid;
            const headerColor =
              unit.tier === 'suburban'
                ? '#3B82F6'
                : unit.tier === 'estate'
                  ? '#15803D'
                  : '#9333EA';
            return (
              <div key={unit.id} className="cartoon-card flex flex-col justify-between overflow-hidden">
                <div>
                  {/* Corrugated Door Visual */}
                  <div
                    className="relative border-b-2 border-[var(--border-strong)] px-5 py-4"
                    style={{
                      background:
                        'repeating-linear-gradient(0deg, #CBD5E1, #CBD5E1 8px, #94A3B8 8px, #94A3B8 11px)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="rounded-lg border-2 border-[var(--border-strong)] px-2.5 py-1 font-mono-num text-sm font-extrabold text-white shadow-[0_2px_0_#231F20]"
                        style={{ backgroundColor: headerColor }}
                      >
                        {unit.unitNumber}
                      </span>
                      <span className="rounded-lg border-2 border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-extrabold text-[var(--text-ink)]">
                        {unit.items.length} Crates
                      </span>
                    </div>
                    {/* Padlock icon on door */}
                    <div className="mt-4 flex justify-center">
                      <div className="h-3 w-16 rounded-full border-2 border-[var(--border-strong)] bg-[#475569]" />
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)]">
                      <span style={{ color: headerColor }}>{unit.tierLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{unit.facilityName}</span>
                    </div>
                    <p className="mt-2 text-sm text-[var(--text-ink)] leading-relaxed">
                      “{unit.rumor}”
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <div className="mb-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-xs font-bold">
                    <span className="text-[var(--text-muted)]">Opening Bid</span>
                    <span className="font-mono-num text-sm text-[var(--text-ink)]">{unit.startBid}c</span>
                  </div>
                  <button
                    type="button"
                    disabled={!canEnter}
                    onClick={() => enterUnitAuction(unit)}
                    className="cartoon-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white whitespace-nowrap"
                    style={{ backgroundColor: headerColor }}
                  >
                    <Gavel className="h-4 w-4" />
                    <span>{canEnter ? 'Roll Up Door & Bid' : `Need ${unit.startBid}c`}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // ---------------- LIVE BIDDING VIEW ----------------
  if (phase === 'BIDDING' && activeUnit) {
    const nextMinBid = highestBidder === 'none' ? activeUnit.startBid : currentBid + 15;
    const progressPct = Math.max(0, Math.min(100, (countdownMs / 5500) * 100));

    return (
      <div className="space-y-6">
        {/* Top Auction Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl border-2 border-[var(--border-strong)] bg-[var(--ink-btn-bg)] px-3 py-1 font-mono-num text-sm font-extrabold text-[var(--ink-btn-text)]">
              {activeUnit.unitNumber}
            </span>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--text-ink)]">
                {activeUnit.facilityName}
              </h1>
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                {activeUnit.tierLabel} · {activeUnit.items.length} hidden finds inside
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => finalizeAuction(true)}
            className="cartoon-btn flex items-center gap-1.5 rounded-xl bg-[var(--bg-card)] px-3.5 py-2 text-xs font-bold text-[var(--text-ink)] hover:bg-rose-500/15 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Pass &amp; Walk Away</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left/Main Stage: Storage Locker Bay + Rivals */}
          <div className="space-y-5 lg:col-span-7">
            {/* Locker Bay Interior with Animated Roll-Up Shutter */}
            <div className="cartoon-card relative overflow-hidden bg-[#2A2627] p-5 text-white">
              {/* Overhead fluorescent light strip */}
              <div className="mx-auto mb-3 h-2 w-40 rounded-full bg-[#FEF08A] shadow-[0_0_24px_#FEF08A]" />

              <div className="relative min-h-[225px] overflow-hidden rounded-xl border-2 border-[#453F41] bg-[#1E1B1C] p-4">
                <img
                  src="/src/assets/images/storage_auction_locker_1796426405425.jpg"
                  alt="Vintage rolled-up storage locker interior with hanging tungsten light and crates"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#161314]/70 via-[#161314]/45 to-[#161314]/88"
                  aria-hidden="true"
                />

                <div className="relative z-10 mb-2 flex items-center justify-between text-xs text-[#FAF8F5]">
                  <span className="flex items-center gap-1.5 font-bold">
                    <Eye className="h-3.5 w-3.5 text-[#FDE047]" />
                    Locker Peek View
                    {extraPeekCount > 0 && (
                      <span className="font-mono-num text-[#FDE047]">(+{extraPeekCount} Peek)</span>
                    )}
                  </span>
                  <span className="font-mono-num">{activeUnit.items.length} Finds Inside</span>
                </div>

                {/* Items & Mystery Crates inside the bay */}
                <div className="relative z-10 grid grid-cols-3 gap-3 sm:grid-cols-6 items-end pt-3">
                  {activeUnit.items.map((item, idx) => {
                    const showSilhouette = activeUnit.revealedSilhouetteIndices.includes(idx);
                    const hasRarityGlint =
                      item.rarity === 'mythic' || item.rarity === 'epic' || item.rarity === 'rare';
                    return (
                      <div
                        key={idx}
                        className="relative flex flex-col items-center justify-end rounded-lg bg-[#181617]/70 p-2 border border-[#453F41]"
                      >
                        {showSilhouette ? (
                          <div className="relative">
                            <ItemIllustration item={item} size={62} silhouetteOnly />
                            {hasRarityGlint && (
                              <span
                                className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    item.rarity === 'mythic'
                                      ? '#FACC15'
                                      : item.rarity === 'epic'
                                        ? '#C084FC'
                                        : '#60A5FA',
                                  boxShadow: `0 0 10px ${RARITY_META[item.rarity].borderColor}`,
                                }}
                                title="Faint luster peeking out"
                              />
                            )}
                          </div>
                        ) : (
                          <div className="relative flex h-[62px] w-[62px] items-center justify-center">
                            <svg width="54" height="54" viewBox="0 0 60 60" aria-hidden="true">
                              <rect
                                x="6"
                                y="14"
                                width="48"
                                height="40"
                                rx="5"
                                fill="#9C6B3F"
                                stroke="#18181B"
                                strokeWidth="3"
                              />
                              <path d="M6 26h48M30 14v40" stroke="#784E29" strokeWidth="2.5" />
                              <text
                                x="30"
                                y="41"
                                textAnchor="middle"
                                fontSize="16"
                                fontWeight="800"
                                fill="#FEF3C7"
                              >
                                ?
                              </text>
                            </svg>
                            {(item.rarity === 'mythic' || item.rarity === 'epic') && (
                              <Sparkles
                                className="absolute -right-0.5 -top-0.5 h-4 w-4"
                                style={{
                                  color: item.rarity === 'mythic' ? '#FACC15' : '#C084FC',
                                }}
                              />
                            )}
                          </div>
                        )}
                        <span className="mt-1 text-[10px] font-semibold text-[#A8A29E]">
                          {showSilhouette ? 'Shadow' : 'Crate'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Animated Corrugated Metal Shutter Door */}
                <div
                  className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center border-b-4 border-[var(--border-strong)] pb-3 transition-transform duration-700 ease-out"
                  style={{
                    background:
                      'repeating-linear-gradient(0deg, #94A3B8, #94A3B8 12px, #64748B 12px, #64748B 16px)',
                    transform: shutterOpen ? 'translateY(-102%)' : 'translateY(0%)',
                  }}
                >
                  <span className="rounded bg-[var(--ink-btn-bg)] px-3 py-1 font-mono-num text-xs font-bold text-[var(--ink-btn-text)]">
                    ROLLING SHUTTER UP...
                  </span>
                </div>
              </div>

              <p className="mt-3 text-xs text-[#E7E5E4]">
                <strong className="text-[#FDE047]">Manager Rumor:</strong> {activeUnit.rumor}
              </p>
            </div>

            {/* 3 AI Bidding Rivals Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {rivals.map((rival) => {
                const isLeading = highestBidder === rival.id;
                return (
                  <div
                    key={rival.id}
                    className={`cartoon-card-sm relative p-3.5 transition-transform duration-150 ${
                      isLeading
                        ? 'bg-amber-500/15 -translate-y-1'
                        : rival.folded
                          ? 'opacity-55 bg-[var(--bg-panel)]'
                          : 'bg-[var(--bg-card)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <CharacterPortrait character={rival.character} size={46} mood={rival.mood} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-sm font-extrabold text-[var(--text-ink)] truncate">
                            {rival.name}
                          </h3>
                        </div>
                        <p className="text-[11px] font-bold text-[var(--text-muted)]">
                          {rival.folded
                            ? 'Folded'
                            : isLeading
                              ? 'High Bidder!'
                              : rival.title}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-ink)] leading-snug">
                      “{rival.quote}”
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Live Auctioneer Podium & Player Controls */}
          <div className="lg:col-span-5">
            <div className="cartoon-card flex h-full flex-col justify-between p-5">
              <div>
                {/* Auctioneer Cadence & Gavel */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--border-strong)] bg-[#E9B44C] ${
                        gavelSlammed ? 'animate-gavel-slam' : ''
                      }`}
                    >
                      <Gavel className="h-5 w-5 text-[#231F20]" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[var(--text-muted)]">Auctioneer Call</p>
                      <p
                        className={`font-display text-lg font-extrabold ${
                          countdownMs <= 1500 ? 'text-[var(--danger)]' : 'text-[var(--text-ink)]'
                        }`}
                      >
                        {cadenceLabel}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num text-sm font-extrabold text-[var(--text-muted)]">
                    {(countdownMs / 1000).toFixed(1)}s
                  </span>
                </div>

                {/* Countdown Bar */}
                <div className="mt-3 h-3.5 w-full overflow-hidden rounded-full border-2 border-[var(--border-strong)] bg-[var(--bg-soft)]">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor:
                        countdownMs > 3000
                          ? '#2B7A5B'
                          : countdownMs > 1500
                            ? '#E9B44C'
                            : '#E63946',
                    }}
                  />
                </div>

                {/* Current Bid Display */}
                <div
                  className={`mt-5 rounded-2xl border-2 border-[var(--border-strong)] p-4 text-center ${
                    highestBidder === 'player' ? 'bg-[var(--success-soft)]' : 'bg-amber-500/15'
                  }`}
                >
                  <p className="text-xs font-bold text-[var(--text-muted)]">
                    Current Bid · Leading: <strong className="text-[var(--text-ink)]">{highestBidderName}</strong>
                  </p>
                  <div className="mt-1 flex items-center justify-center gap-2">
                    <Coins className="h-6 w-6 text-[var(--gold)]" />
                    <span className="font-mono-num text-4xl font-extrabold text-[var(--text-ink)]">
                      {currentBid}c
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
                    Your Wallet: <span className="font-mono-num text-[var(--text-ink)]">{coins}c</span>
                  </p>
                </div>

                {/* Bidding Action Buttons */}
                <div className="mt-5 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={
                        gavelSlammed || highestBidder === 'player' || coins < nextMinBid
                      }
                      onClick={() => handlePlayerBid(15, false)}
                      className="cartoon-btn rounded-xl bg-[#2B7A5B] px-3 py-3 text-sm font-extrabold text-white whitespace-nowrap"
                    >
                      {highestBidder === 'none'
                        ? `Open (${activeUnit.startBid}c)`
                        : `Bid +15 (${currentBid + 15}c)`}
                    </button>

                    <button
                      type="button"
                      disabled={
                        gavelSlammed ||
                        highestBidder === 'player' ||
                        coins < (highestBidder === 'none' ? activeUnit.startBid + 40 : currentBid + 40)
                      }
                      onClick={() => handlePlayerBid(40, false)}
                      className="cartoon-btn rounded-xl bg-[#1D4ED8] px-3 py-3 text-sm font-extrabold text-white whitespace-nowrap"
                    >
                      Raise +40 ({(highestBidder === 'none' ? activeUnit.startBid : currentBid) + 40}c)
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={
                      gavelSlammed ||
                      highestBidder === 'player' ||
                      coins < (highestBidder === 'none' ? activeUnit.startBid + 90 : currentBid + 90)
                    }
                    onClick={() => handlePlayerBid(90, true)}
                    className="cartoon-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#E07A3F] px-4 py-3 text-sm font-extrabold text-white whitespace-nowrap"
                  >
                    <Gavel className="h-4 w-4" />
                    <span>
                      Power Bid +90 ({(highestBidder === 'none' ? activeUnit.startBid : currentBid) + 90}c) — Intimidates Rivals!
                    </span>
                  </button>

                  {highestBidder === 'player' && (
                    <p className="text-center text-xs font-bold text-[var(--success-text)]">
                      You hold the high bid! Hold steady until the gavel drops...
                    </p>
                  )}
                </div>
              </div>

              {/* Live Bid Ticker Log */}
              <div className="mt-5 border-t border-[var(--border-hairline)] pt-3">
                <p className="text-xs font-bold text-[var(--text-muted)]">Auction Floor Feed</p>
                <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-ink)]">
                  {bidLog.map((line, i) => (
                    <li key={i} className={i === 0 ? 'font-bold' : 'text-[var(--text-muted)]'}>
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- UNPACKING HAUL VIEW (PLAYER WON!) ----------------
  if (phase === 'UNPACKING' && activeUnit) {
    const allUnpacked = unpackedIndices.size >= wonOwnedItems.length;
    return (
      <div className="relative space-y-6">
        <ConfettiBurst active={true} rarity={netProfit > 80 ? 'mythic' : 'rare'} />

        <section className="cartoon-card bg-gradient-to-r from-[#ECFDF5] via-[#FFFDF8] to-[#FEF3C7] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold text-[var(--success-text)]">
                SOLD! You Won {activeUnit.unitNumber} · {activeUnit.facilityName}
              </p>
              <h1 className="font-display mt-0.5 text-2xl sm:text-3xl font-extrabold text-[var(--text-ink)]">
                Crack Open Your Locker Haul
              </h1>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Tap each sealed crate to reveal what was hiding inside, or unpack everything at once.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {!allUnpacked && (
                <button
                  type="button"
                  onClick={unpackAllCrates}
                  className="cartoon-btn flex items-center gap-2 rounded-xl bg-[#E07A3F] px-4 py-2.5 text-sm font-extrabold text-white whitespace-nowrap"
                >
                  <Package className="h-4 w-4" />
                  <span>Unpack All Crates</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setPhase('LOBBY');
                }}
                className="cartoon-btn rounded-xl bg-[var(--ink-btn-bg)] px-4 py-2.5 text-sm font-extrabold text-[var(--ink-btn-text)] whitespace-nowrap"
              >
                Back to Auction Lot
              </button>
            </div>
          </div>

          {/* Profit / Loss Tally once all unpacked */}
          {allUnpacked && (
            <div className="mt-5 grid grid-cols-1 gap-3 border-t-2 border-[var(--border-hairline)] pt-4 sm:grid-cols-3">
              <div className="rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-3">
                <p className="text-xs font-bold text-[var(--text-muted)]">Winning Bid Paid</p>
                <p className="font-mono-num mt-0.5 text-xl font-extrabold text-[var(--text-ink)]">
                  -{finalPaid}c
                </p>
              </div>
              <div className="rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-3">
                <p className="text-xs font-bold text-[var(--text-muted)]">Estimated Haul Value</p>
                <p className="font-mono-num mt-0.5 text-xl font-extrabold text-blue-700 dark:text-blue-300">
                  {totalHaulValue}c
                </p>
              </div>
              <div
                className={`rounded-xl border-2 border-[var(--border-strong)] p-3 ${
                  netProfit >= 0 ? 'bg-[var(--success-soft)]' : 'bg-rose-500/15'
                }`}
              >
                <p className="text-xs font-bold text-[var(--text-muted)]">Auction Net Result</p>
                <p
                  className={`font-mono-num mt-0.5 flex items-center gap-1.5 text-xl font-extrabold ${
                    netProfit >= 0 ? 'text-[var(--success-text)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {netProfit >= 0 ? (
                    <TrendingUp className="h-5 w-5" />
                  ) : (
                    <TrendingDown className="h-5 w-5" />
                  )}
                  <span>
                    {netProfit >= 0 ? `+${netProfit}c Profit!` : `${netProfit}c Loss`}
                  </span>
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Crates Grid */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wonOwnedItems.map((owned, idx) => {
            const isOpen = unpackedIndices.has(idx);
            const cat = getCatalogItem(owned.catalogId);
            const rarity = RARITY_META[cat.rarity];
            const sellVal = getItemSellValue(owned, coinMultiplier);
            const alreadySold = soldInHaul.has(owned.instanceId);

            if (!isOpen) {
              return (
                <button
                  key={owned.instanceId}
                  type="button"
                  onClick={() => unpackCrate(idx)}
                  className="cartoon-card flex flex-col items-center justify-center gap-3 bg-[var(--bg-soft)] p-8 text-center transition-transform hover:-translate-y-1"
                >
                  <svg width="82" height="82" viewBox="0 0 80 80" aria-hidden="true">
                    <rect x="10" y="18" width="60" height="50" rx="8" fill="#C98B4B" stroke="#231F20" strokeWidth="3.5" />
                    <path d="M10 34h60M40 18v50" stroke="#9A6330" strokeWidth="3" />
                    <circle cx="40" cy="43" r="11" fill="#FDE047" stroke="#231F20" strokeWidth="3" />
                    <text x="40" y="49" textAnchor="middle" fontSize="16" fontWeight="800" fill="#231F20">
                      ?
                    </text>
                  </svg>
                  <span className="font-display text-lg font-extrabold text-[var(--text-ink)]">
                    Tap to Crack Crate #{idx + 1}
                  </span>
                </button>
              );
            }

            return (
              <div
                key={owned.instanceId}
                className={`cartoon-card-sm animate-pop-reveal flex flex-col justify-between p-4 ${
                  alreadySold ? 'opacity-55' : ''
                }`}
              >
                <div>
                  <div
                    className="flex h-32 items-center justify-center rounded-xl border border-[var(--border-hairline)]"
                    style={{ backgroundColor: rarity.softBg }}
                  >
                    <ItemIllustration item={cat} size={96} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs font-bold">
                    <span style={{ color: rarity.color }}>{rarity.label}</span>
                    <span className="font-mono-num text-[var(--text-ink)]">Est. {sellVal}c</span>
                  </div>
                  <h3 className="font-display mt-0.5 text-lg font-extrabold text-[var(--text-ink)]">
                    {cat.name}
                  </h3>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={alreadySold}
                    onClick={() => onInspectItem(owned)}
                    className="cartoon-btn flex-1 rounded-lg bg-amber-500/15 px-3 py-2 text-xs font-bold text-[var(--text-ink)] whitespace-nowrap"
                  >
                    Inspect Item
                  </button>
                  <button
                    type="button"
                    disabled={alreadySold}
                    onClick={() => {
                      soundEngine.playCoin();
                      onSellItem(owned.instanceId);
                      setSoldInHaul((prev) => new Set(prev).add(owned.instanceId));
                    }}
                    className="cartoon-btn rounded-lg bg-[var(--bg-card)] px-3 py-2 text-xs font-bold text-[var(--text-ink)] whitespace-nowrap"
                  >
                    {alreadySold ? 'Sold' : `Sell +${sellVal}c`}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // ---------------- OUTBID / PASSED REVEAL VIEW ----------------
  if (phase === 'OUTBID' && activeUnit) {
    const winningRival = rivals.find((r) => r.id === highestBidder) ?? rivals[0];
    const unitTotal = activeUnit.items.reduce((s, i) => s + i.baseValue, 0);

    return (
      <div className="space-y-6">
        <section className="cartoon-card p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <CharacterPortrait character={winningRival.character} size={68} mood="sold" />
              <div>
                <p className="text-xs font-bold text-[var(--danger)]">
                  Sold to {winningRival.name} for {currentBid}c
                </p>
                <h1 className="font-display text-2xl font-extrabold text-[var(--text-ink)]">
                  See What Was Inside {activeUnit.unitNumber}
                </h1>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Total locker value was <strong className="font-mono-num text-[var(--text-ink)]">{unitTotal}c</strong> —{' '}
                  {unitTotal < currentBid
                    ? `smart fold! ${winningRival.name} overpaid by ${currentBid - unitTotal}c.`
                    : `tough miss! ${winningRival.name} walked away with a sweet haul.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setPhase('LOBBY');
              }}
              className="cartoon-btn rounded-xl bg-[var(--ink-btn-bg)] px-5 py-2.5 text-sm font-extrabold text-[var(--ink-btn-text)] whitespace-nowrap shrink-0"
            >
              Next Auction Unit
            </button>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {activeUnit.items.map((cat, idx) => {
            const rarity = RARITY_META[cat.rarity];
            const wouldBeNew = !discoveredSet.has(cat.catalogId);
            return (
              <div key={idx} className="cartoon-card-sm p-3 text-center">
                <div
                  className="mx-auto flex h-24 items-center justify-center rounded-lg border border-[var(--border-hairline)]"
                  style={{ backgroundColor: rarity.softBg }}
                >
                  <ItemIllustration item={cat} size={74} />
                </div>
                <p className="mt-2 text-[11px] font-bold" style={{ color: rarity.color }}>
                  {rarity.label} {wouldBeNew ? '· Unseen' : ''}
                </p>
                <p className="font-display text-xs font-extrabold text-[var(--text-ink)] truncate">
                  {cat.name}
                </p>
                <p className="font-mono-num text-xs font-bold text-[var(--text-muted)]">{cat.baseValue}c</p>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  return null;
};
