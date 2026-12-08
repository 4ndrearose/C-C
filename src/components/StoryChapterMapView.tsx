import React, { useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Gift,
  Grid2x2,
  Home,
  Lock,
  PackageOpen,
  Recycle,
  Sparkles,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import { DOLLHOUSE_ROOMS } from '../game/miniaturesCatalog';
import { soundEngine } from '../game/soundEngine';
import {
  EvaluatedStoryChapter,
  StoryChapterDef,
  UnifiedDuplicateSummary,
} from '../game/treasureStoryEngine';
import { StoryChapterId } from '../game/types';

interface StoryChapterMapViewProps {
  chapters: EvaluatedStoryChapter[];
  duplicateSummary: UnifiedDuplicateSummary;
  onClaimStoryChapter: (chapterId: StoryChapterId) => void;
  onRecycleAllToTokens: () => void;
  onCraftWildStamp: () => void;
  onRecycleToRaffleTickets: () => void;
  onNavigateTarget: (target: 'dress' | 'thrift' | 'capsules' | 'claw' | 'bingo' | 'dollhouse') => void;
}

const GOAL_ICON = {
  dress: Sparkles,
  thrift: Tag,
  capsule: PackageOpen,
  dollhouse: Home,
  claw: Gift,
  bingo: Grid2x2,
  vault: Crown,
  recycle: Recycle,
  raffle: Ticket,
  look: Sparkles,
};

const GOAL_NAV: Record<
  keyof typeof GOAL_ICON,
  'dress' | 'thrift' | 'capsules' | 'claw' | 'bingo' | 'dollhouse'
> = {
  dress: 'dress',
  thrift: 'thrift',
  capsule: 'capsules',
  dollhouse: 'dollhouse',
  claw: 'claw',
  bingo: 'bingo',
  vault: 'thrift',
  recycle: 'thrift',
  raffle: 'bingo',
  look: 'dress',
};

/** 3-Panel Illustrated Memory Postcard (Pure Visual Storytelling + 1-Line Caption) */
const MemoryPostcardModal: React.FC<{
  chapter: StoryChapterDef;
  onClose: () => void;
}> = ({ chapter, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-4 p-4 sm:p-5"
        style={{
          background: '#FFFDF7',
          borderColor: '#1E2230',
          boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Postcard Top Header + Airmail Stamp */}
        <div className="mb-3 flex items-center justify-between border-b-2 border-dashed border-stone-300 pb-2.5">
          <div>
            <div className="font-mono text-[11px] font-bold text-stone-500">
              CHAPTER 0{chapter.chapterNum} · MEMORY POSTCARD
            </div>
            <h3 className="font-display text-xl font-bold text-slate-900">{chapter.title}</h3>
          </div>
          <div className="flex items-center gap-2">
            <div
              className="flex h-12 w-10 flex-col items-center justify-center rounded border-2 border-dashed font-mono text-[9px] font-extrabold text-white"
              style={{ background: chapter.paletteHex, borderColor: '#1E2230' }}
            >
              <Crown size={14} />
              <span>0{chapter.chapterNum}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-300 p-1.5 text-slate-700 hover:bg-stone-100 cursor-pointer"
              aria-label="Close postcard"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 3-Panel Illustrated Comic Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((panelIdx) => (
            <div
              key={panelIdx}
              className="flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-[#1E2230] p-2"
              style={{
                background:
                  panelIdx === 0
                    ? `linear-gradient(155deg, ${chapter.paletteHex}22, ${chapter.accentHex}44)`
                    : panelIdx === 1
                      ? `linear-gradient(155deg, ${chapter.paletteHex}, #1E2230)`
                      : `linear-gradient(155deg, #FEF3C7, ${chapter.accentHex}66)`,
              }}
            >
              <svg viewBox="0 0 80 80" className="h-24 w-24">
                {panelIdx === 0 && (
                  <g stroke="#1E2230" strokeWidth="2.5" strokeLinejoin="round">
                    <path d="M12 36 L40 16 L68 36 Z" fill={chapter.paletteHex} />
                    <rect x="18" y="36" width="44" height="30" rx="3" fill="#FFFDF8" />
                    <rect x="33" y="46" width="14" height="20" rx="2" fill={chapter.accentHex} />
                    <circle cx="26" cy="48" r="5" fill="#BAE6FD" />
                    <circle cx="54" cy="48" r="5" fill="#BAE6FD" />
                  </g>
                )}
                {panelIdx === 1 && (
                  <g stroke="#FFFDF8" strokeWidth="2.4" strokeLinejoin="round">
                    <circle cx="40" cy="36" r="20" fill={chapter.accentHex} stroke="#1E2230" />
                    <path d="M22 36 H58" stroke="#1E2230" strokeWidth="2.5" />
                    <circle cx="40" cy="36" r="6" fill="#FFFFFF" stroke="#1E2230" />
                    <path d="M28 62 H52" stroke={chapter.accentHex} strokeWidth="3.5" strokeLinecap="round" />
                  </g>
                )}
                {panelIdx === 2 && (
                  <g stroke="#1E2230" strokeWidth="2.4" strokeLinejoin="round">
                    <rect x="16" y="20" width="48" height="44" rx="5" fill="#FFFDF8" />
                    <path d="M16 48 H64" stroke="#C59A6C" strokeWidth="6" />
                    <circle cx="40" cy="34" r="10" fill={chapter.paletteHex} />
                    <path d="M35 34 L39 38 L46 30" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                  </g>
                )}
              </svg>
            </div>
          ))}
        </div>

        {/* Single Concise Postcard Caption */}
        <div className="mt-3.5 flex items-center justify-between">
          <p className="font-display text-sm italic text-slate-800">
            “{chapter.postcardCaption}” — {chapter.characterName}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-1.5 text-xs font-extrabold text-white cursor-pointer"
            style={{ background: chapter.paletteHex }}
          >
            Keep
          </button>
        </div>
      </div>
    </div>
  );
};

export const StoryChapterMapView: React.FC<StoryChapterMapViewProps> = ({
  chapters,
  duplicateSummary,
  onClaimStoryChapter,
  onRecycleAllToTokens,
  onCraftWildStamp,
  onRecycleToRaffleTickets,
  onNavigateTarget,
}) => {
  const [viewingPostcard, setViewingPostcard] = useState<StoryChapterDef | null>(null);

  return (
    <div className="space-y-4">
      {/* Visual 6-Chapter Story Path */}
      <div
        className="rounded-2xl border-2 p-4"
        style={{
          background: 'var(--bg-card)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold" style={{ color: 'var(--text-ink)' }}>
              Grandma Clara’s Boutique Story
            </h2>
            <div className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {chapters.filter((c) => c.isClaimed).length}/6 Memory Postcards Restored
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {chapters.map((ch) => (
              <span
                key={ch.def.id}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-extrabold"
                style={{
                  background: ch.isClaimed
                    ? '#15803D'
                    : ch.isComplete && ch.isUnlocked
                      ? '#F59E0B'
                      : 'var(--bg-soft)',
                  borderColor: 'var(--border-strong)',
                  color: ch.isClaimed || (ch.isComplete && ch.isUnlocked) ? '#FFFFFF' : 'var(--text-muted)',
                }}
              >
                {ch.isClaimed ? '✓' : ch.def.chapterNum}
              </span>
            ))}
          </div>
        </div>

        {/* 6 Visual Chapter Cards Grid */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {chapters.map((ch) => {
            const roomName = ch.def.unlocksRoomId
              ? DOLLHOUSE_ROOMS.find((r) => r.id === ch.def.unlocksRoomId)?.shortName
              : null;
            const canClaim = ch.isUnlocked && ch.isComplete && !ch.isClaimed;

            return (
              <div
                key={ch.def.id}
                className="flex flex-col justify-between rounded-xl border-2 p-3.5 transition-transform"
                style={{
                  background: ch.isClaimed ? 'var(--bg-soft)' : 'var(--bg-card)',
                  borderColor: canClaim
                    ? '#D97706'
                    : ch.isClaimed
                      ? '#15803D'
                      : 'var(--border-strong)',
                  opacity: ch.isUnlocked ? 1 : 0.65,
                }}
              >
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-extrabold text-white"
                        style={{ background: ch.def.paletteHex }}
                      >
                        {ch.def.chapterNum}
                      </span>
                      <h3 className="font-display text-sm font-bold" style={{ color: 'var(--text-ink)' }}>
                        {ch.def.title}
                      </h3>
                    </div>
                    {ch.isClaimed ? (
                      <Check size={16} className="text-emerald-600" strokeWidth={3} />
                    ) : !ch.isUnlocked ? (
                      <Lock size={14} style={{ color: 'var(--text-muted)' }} />
                    ) : null}
                  </div>

                  {/* Icon-Led Goal Rows (1-Tap Deep Link) */}
                  <div className="space-y-1.5">
                    {ch.goals.map((g) => {
                      const GIcon = GOAL_ICON[g.icon];
                      const done = g.current >= g.target;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            if (!done && ch.isUnlocked) {
                              soundEngine.playClick();
                              onNavigateTarget(GOAL_NAV[g.icon]);
                            }
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                          style={{
                            background: done ? 'var(--success-soft)' : 'var(--bg-soft)',
                            color: done ? 'var(--success-text)' : 'var(--text-ink)',
                          }}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <GIcon size={13} />
                            <span>{g.label}</span>
                          </span>
                          <span className="font-mono text-[11px] font-extrabold tabular-nums">
                            {done ? '✓' : `${g.current}/${g.target}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Reward Footer + Action */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
                    <span>+{ch.def.rewardTokens} Tokens</span>
                    {roomName && (
                      <>
                        <span>·</span>
                        <span style={{ color: ch.def.paletteHex }}>+{roomName}</span>
                      </>
                    )}
                  </div>

                  {canClaim ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playReveal('epic');
                        onClaimStoryChapter(ch.def.id);
                        setViewingPostcard(ch.def);
                      }}
                      className="rounded-lg bg-amber-500 px-3 py-1 text-xs font-extrabold text-slate-950 cursor-pointer"
                    >
                      Claim
                    </button>
                  ) : ch.isClaimed ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setViewingPostcard(ch.def);
                      }}
                      className="rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-ink)',
                      }}
                    >
                      Postcard
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Unified Duplicate Alchemy Counter (Fashion + Miniatures) */}
      <div
        className="rounded-2xl border-2 p-4"
        style={{
          background: 'var(--bg-card)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
              style={{ background: '#15803D' }}
            >
              <Recycle size={20} />
            </div>
            <div>
              <h3 className="font-display text-base font-bold" style={{ color: 'var(--text-ink)' }}>
                Duplicate Alchemy Counter
              </h3>
              <div className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {duplicateSummary.spareFashionInstances.length} Fashion Spares ·{' '}
                {duplicateSummary.spareMiniInstances.length} Mini Spares · 8 Shards = 1 Token
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={duplicateSummary.totalSpareCount < 1}
              onClick={() => {
                soundEngine.playCoin();
                onRecycleAllToTokens();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold disabled:opacity-40 cursor-pointer"
              style={{ background: '#15803D', color: '#FFFFFF' }}
            >
              <Coins size={14} />
              <span>
                {duplicateSummary.estimatedTokenYield > 0
                  ? `All Spares → +${duplicateSummary.estimatedTokenYield} Tok`
                  : `Add +${duplicateSummary.totalShardValue} Tok Shards (/8)`}
              </span>
            </button>

            <button
              type="button"
              disabled={duplicateSummary.totalSpareCount < 4}
              onClick={() => {
                soundEngine.playPop();
                onRecycleToRaffleTickets();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-bold disabled:opacity-40 cursor-pointer"
              style={{
                background: 'var(--bg-soft)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              <Ticket size={14} className="text-rose-600" />
              <span>4 Spares → +1 Ticket</span>
            </button>

            <button
              type="button"
              disabled={duplicateSummary.totalSpareCount < 5}
              onClick={() => {
                soundEngine.playInkStamp();
                onCraftWildStamp();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-bold disabled:opacity-40 cursor-pointer"
              style={{
                background: 'var(--bg-soft)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              <Grid2x2 size={14} className="text-amber-600" />
              <span>5 Spares → +1 Wild Stamp</span>
            </button>
          </div>
        </div>
      </div>

      {viewingPostcard && (
        <MemoryPostcardModal chapter={viewingPostcard} onClose={() => setViewingPostcard(null)} />
      )}
    </div>
  );
};
