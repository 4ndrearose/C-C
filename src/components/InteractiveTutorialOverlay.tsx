import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Check,
  Gift,
  PackageOpen,
  Shirt,
  Sparkles,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/soundEngine';
import { CharacterPortrait } from './CharacterPortraits';

export type TutorialStepId = 'unboxFirst' | 'dressFirst' | 'curateFirst' | 'complete';

interface InteractiveTutorialOverlayProps {
  step: TutorialStepId;
  avatarName: string;
  inventoryCount: number;
  equippedCount: number;
  curatedCount: number;
  hasMuse: boolean;
  hiddenForModal?: boolean;
  onQuickAction: () => void;
  onNextStep: () => void;
  onFinishClaim: () => void;
  onSkip: () => void;
}

const STEP_ORDER: TutorialStepId[] = ['unboxFirst', 'dressFirst', 'curateFirst', 'complete'];

interface SpotlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function findSpotlightTarget(step: TutorialStepId): HTMLElement | null {
  const selectorsByStep: Record<TutorialStepId, string[]> = {
    unboxFirst: [
      '[data-tutorial-target="unbox-pack"]',
      '[data-tutorial-target="nav-missions"]',
      '[data-tutorial-target="nav-dress"]',
    ],
    dressFirst: [
      '[data-tutorial-target="first-garment"]',
      '[data-tutorial-target="wardrobe-grid"]',
      '[data-tutorial-target="nav-dress"]',
    ],
    curateFirst: [
      '[data-tutorial-target="nav-catalog"]',
    ],
    complete: [],
  };

  for (const sel of selectorsByStep[step]) {
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(sel));
    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      if (r.width > 8 && r.height > 8) {
        return el;
      }
    }
  }
  return null;
}

export const InteractiveTutorialOverlay: React.FC<InteractiveTutorialOverlayProps> = ({
  step,
  avatarName,
  inventoryCount,
  equippedCount,
  curatedCount,
  hasMuse,
  hiddenForModal = false,
  onQuickAction,
  onNextStep,
  onFinishClaim,
  onSkip,
}) => {
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);

  useEffect(() => {
    if (hiddenForModal || step === 'complete') {
      setSpotlight(null);
      return;
    }

    const measure = () => {
      const el = findSpotlightTarget(step);
      if (!el) {
        setSpotlight(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const pad = 8;
      setSpotlight({
        left: Math.max(4, r.left - pad),
        top: Math.max(4, r.top - pad),
        width: r.width + pad * 2,
        height: r.height + pad * 2,
      });
    };

    // Scroll target gently into view when step switches
    const initialEl = findSpotlightTarget(step);
    if (initialEl) {
      const r = initialEl.getBoundingClientRect();
      if (r.top < 72 || r.bottom > window.innerHeight - 170) {
        initialEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    measure();
    const interval = window.setInterval(measure, 240);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step, hiddenForModal, inventoryCount, equippedCount, curatedCount, hasMuse]);

  if (hiddenForModal) return null;

  const name = avatarName.trim() || 'your avatar';
  const stepIndex = STEP_ORDER.indexOf(step);

  const stepConfig: Record<
    TutorialStepId,
    {
      title: string;
      message: string;
      pointerLabel: string;
      actionLabel: string | null;
      nextLabel: string;
      icon: React.ReactNode;
      hint: string;
      statusNote: string;
    }
  > = {
    unboxFirst: {
      title: 'Step 1 · Style to Earn Your First Piece',
      message: hasMuse
        ? `Nice look! Your first Styling Brief is ready — claim your earned Everyday Basics drop now.`
        : `${name}'s closet starts empty. Change hair, makeup, nails, pose, or backdrop in the Salon to earn your very first Everyday Basic!`,
      pointerLabel: hasMuse ? 'Claim Earned Pack!' : 'Customize in Salon!',
      actionLabel: hasMuse ? 'Claim Earned Pack' : 'Open Salon',
      nextLabel: 'Skip',
      icon: <PackageOpen className="h-3.5 w-3.5" />,
      hint: hasMuse ? 'Brief Ready' : 'Salon',
      statusNote: hasMuse
        ? 'Brief complete — claim your first earned piece'
        : 'Every reward is earned by your actions',
    },
    dressFirst: {
      title: 'Step 2 · Put On Your Earned Piece',
      message:
        equippedCount > 0
          ? `${name} is wearing ${equippedCount} piece${equippedCount === 1 ? '' : 's'}! Next, explore the Basics Catalog.`
          : `Tap the highlighted item card in your Closet to dress ${name} in your first earned garment!`,
      pointerLabel: 'Tap to Wear!',
      actionLabel: equippedCount === 0 ? 'Go to Closet' : null,
      nextLabel: equippedCount > 0 ? 'Next: Catalog' : 'Skip',
      icon: <Shirt className="h-3.5 w-3.5" />,
      hint: 'Dress',
      statusNote:
        equippedCount > 0
          ? 'Looking great — ready for Catalog!'
          : 'Auto-advances when you put on a piece',
    },
    curateFirst: {
      title: 'Step 3 · Star a Wishlist Item',
      message:
        curatedCount > 0
          ? `You starred ${curatedCount} wishlist piece${curatedCount === 1 ? '' : 's'}! Ready to open your studio.`
          : `Open Everyday Basics in the Catalog and tap a star to track a piece you want to collect next (earns a Milestone too!).`,
      pointerLabel: 'Browse Catalog!',
      actionLabel: curatedCount === 0 ? 'Open Catalog' : null,
      nextLabel: curatedCount > 0 ? 'Finish Tour' : 'Next',
      icon: <Archive className="h-3.5 w-3.5" />,
      hint: 'Catalog',
      statusNote: 'Auto-advances when you star an item',
    },
    complete: {
      title: `${name}'s Studio is Open!`,
      message: `Complete Styling Briefs and Milestones to earn packs, build your wardrobe slowly, and level up to reveal Curate Gallery (Lv.1), Lucky Wheel (Lv.2), Design Studio (Lv.3), and 8 more collections!`,
      pointerLabel: '',
      actionLabel: 'Go to Missions',
      nextLabel: '',
      icon: <Gift className="h-4 w-4" />,
      hint: 'Lv.0 → Lv.7',
      statusNote: 'New series & studios reveal as you level up',
    },
  };

  const cfg = stepConfig[step];
  const isComplete = step === 'complete';

  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;

  // Place tutorial card at the top if spotlight is near the bottom, otherwise at the bottom
  const placeCardAtTop = Boolean(spotlight && spotlight.top + spotlight.height > vh - 215);

  // Position bouncing visual arrow above or below the spotlight ring
  const arrowAbove = Boolean(spotlight && spotlight.top > 96);
  const arrowCenterX = spotlight
    ? Math.max(76, Math.min(vw - 76, spotlight.left + spotlight.width / 2))
    : vw / 2;

  return (
    <>
      {/* VISUAL SPOTLIGHT SCRIM: Greys/dims everything EXCEPT the highlighted target!
          Uses pointer-events-none so the player can tap straight through onto the circled element. */}
      {spotlight && !isComplete ? (
        <div
          className="pointer-events-none fixed inset-0 z-[38]"
          aria-hidden="true"
        >
          {/* SVG Full-Viewport Dim Mask with crisp rounded cutout hole */}
          <svg className="h-full w-full" width={vw} height={vh}>
            <defs>
              <mask id="tutorial-spotlight-mask">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                <rect
                  x={spotlight.left}
                  y={spotlight.top}
                  width={spotlight.width}
                  height={spotlight.height}
                  rx="18"
                  ry="18"
                  fill="black"
                />
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(14, 10, 20, 0.62)"
              mask="url(#tutorial-spotlight-mask)"
            />
          </svg>

          {/* Animated Hand-Drawn Glowing Ring / Circle Around Target */}
          <div
            className="fixed rounded-[20px] border-[3px] border-dashed border-[#FDE047] shadow-[0_0_0_4px_rgba(20,184,166,0.45),0_0_24px_rgba(253,224,71,0.55)] animate-pulse"
            style={{
              left: spotlight.left - 3,
              top: spotlight.top - 3,
              width: spotlight.width + 6,
              height: spotlight.height + 6,
            }}
          />

          {/* Bouncing Hand-Drawn Arrow + Callout Pill Pointing Right At Target */}
          <div
            className="fixed flex flex-col items-center animate-bounce"
            style={{
              left: arrowCenterX,
              top: arrowAbove ? spotlight.top - 64 : spotlight.top + spotlight.height + 10,
              transform: 'translateX(-50%)',
            }}
          >
            {arrowAbove ? (
              <>
                <span className="rounded-full border-2 border-[#2B1D2C] bg-[#FDE047] px-3 py-1 font-display text-[11px] font-black text-[#2B1D2C] shadow-lg whitespace-nowrap">
                  {cfg.pointerLabel}
                </span>
                <svg width="36" height="30" viewBox="0 0 36 30" className="drop-shadow-md">
                  <path
                    d="M 18 2 C 16 10 17 17 18 24"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 10 17 L 18 26 L 26 17"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </>
            ) : (
              <>
                <svg width="36" height="30" viewBox="0 0 36 30" className="drop-shadow-md">
                  <path
                    d="M 18 28 C 16 20 17 13 18 6"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 10 13 L 18 4 L 26 13"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="rounded-full border-2 border-[#2B1D2C] bg-[#FDE047] px-3 py-1 font-display text-[11px] font-black text-[#2B1D2C] shadow-lg whitespace-nowrap">
                  {cfg.pointerLabel}
                </span>
              </>
            )}
          </div>
        </div>
      ) : isComplete ? (
        <div
          className="pointer-events-none fixed inset-0 z-[38] bg-[#0E0A14]/45 backdrop-blur-[1px]"
          aria-hidden="true"
        />
      ) : null}

      {/* Floating Guide Card (Auto-dodges the spotlighted element!) */}
      <div
        className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 transition-all duration-200 ${
          placeCardAtTop ? 'top-16' : 'bottom-20 md:bottom-4'
        }`}
        role="region"
        aria-label="Interactive tutorial"
      >
        <div className="animate-equip-bounce pointer-events-auto w-full max-w-xl rounded-2xl border-2 border-[var(--accent)] bg-[var(--bg-card)]/96 p-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-start gap-3">
            {/* Lady Celeste Guide Portrait */}
            <div className="shrink-0">
              <CharacterPortrait character="celeste" size={46} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
                    Lady Celeste · Stylist Guide
                  </div>
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-display text-xs sm:text-sm font-black text-[var(--text-ink)]">
                      {cfg.title}
                    </span>
                    <span className="shrink-0 text-[10px] font-extrabold text-[var(--accent-ink)]">
                      · {cfg.hint}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="hidden sm:flex items-center gap-1" aria-hidden="true">
                    {STEP_ORDER.map((id, idx) => (
                      <span
                        key={id}
                        className={`h-1.5 rounded-full transition-all ${
                          idx < stepIndex
                            ? 'w-3 bg-[var(--success)]'
                            : idx === stepIndex
                              ? 'w-5 bg-[var(--accent)]'
                              : 'w-1.5 bg-[var(--border-strong)]'
                        }`}
                      />
                    ))}
                  </div>

                  {!isComplete && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onSkip();
                      }}
                      title="Skip tutorial"
                      aria-label="Skip tutorial"
                      className="play-icon-btn flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-ink)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-1 text-xs leading-snug text-[var(--text-muted)]">
                {cfg.message}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--text-subtle)]">
                  {isComplete ? (
                    <>
                      <Sparkles className="h-3 w-3 text-[var(--accent)]" />
                      <span>{cfg.statusNote}</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3 w-3 text-[var(--success)]" />
                      <span>{cfg.statusNote}</span>
                    </>
                  )}
                </span>

                <div className="flex items-center gap-1.5">
                  {isComplete ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playReveal('rare');
                        onFinishClaim();
                      }}
                      className="btn-boutique-success min-h-[34px] px-3.5 py-1.5 text-xs"
                    >
                      {cfg.icon}
                      <span>{cfg.actionLabel}</span>
                    </button>
                  ) : (
                    <>
                      {cfg.actionLabel && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPop();
                            onQuickAction();
                          }}
                          className="btn-boutique-primary min-h-[34px] px-3 py-1.5 text-xs"
                        >
                          {cfg.icon}
                          <span>{cfg.actionLabel}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onNextStep();
                        }}
                        className={
                          !cfg.actionLabel
                            ? 'btn-boutique-primary min-h-[34px] px-3 py-1.5 text-xs'
                            : 'btn-boutique-secondary min-h-[34px] px-2.5 py-1.5 text-xs'
                        }
                      >
                        <span>{cfg.nextLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
