import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import { soundEngine } from '../game/soundEngine';

interface HoldInfoPopup {
  title: string;
  body: string;
  badge?: string;
  series?: string;
  meta?: string;
  x: number;
  y: number;
}

interface HoldChargingState {
  x: number;
  y: number;
}

const HOLD_DELAY_MS = 620;
const CHARGE_RING_DELAY_MS = 240;
const MOVE_CANCEL_PX = 10;

const GAME_KNOWLEDGE_HINTS: {
  match: RegExp;
  title?: string;
  badge: string;
  body: string;
}[] = [
  {
    match: /\b(unbox|open first pack|free pack|reward pack|inspiration pack)\b/i,
    badge: 'Pack',
    body: 'Rip open a free pack for new wardrobe drops.',
  },
  {
    match: /\b(style|style power)\b/i,
    badge: 'Style',
    body: 'Score from worn clothes, beauty, and set bonuses.',
  },
  {
    match: /\b(luck|clover)\b/i,
    badge: 'Luck',
    body: 'Grows as you play to boost Rare, Epic, and Mythic pulls.',
  },
  {
    match: /\b(clothes|all clothes|wardrobe)\b/i,
    badge: 'Wardrobe',
    body: 'Tap any piece to wear or remove it.',
  },
  {
    match: /\b(salon|wigs|makeup)\b/i,
    badge: 'Salon',
    body: 'Change hair, eyes, lips, skin tone, and nails.',
  },
  {
    match: /\b(nails|manicure|almond|coffin|stiletto)\b/i,
    badge: 'Nails',
    body: 'Pick nail shape and polish finish.',
  },
  {
    match: /\b(pose|classic|tilt|wave|runway|sassy|float)\b/i,
    badge: 'Pose',
    body: 'Switch stance. Level up to unlock more poses.',
  },
  {
    match: /\b(layers|layer order)\b/i,
    badge: 'Layers',
    body: 'Reorder which pieces sit in front or behind.',
  },
  {
    match: /\b(filter|sort|wearing first)\b/i,
    badge: 'Filters',
    body: 'Filter by rarity, series, worn status, or dupes.',
  },
  {
    match: /\b(sets|codex|collection)\b/i,
    badge: 'Sets',
    body: 'Complete matching series sets for bonus rewards.',
  },
  {
    match: /\b(pedestal|curate|gallery|vitrine|spotlight|auto-curate)\b/i,
    badge: 'Gallery',
    body: 'Display favorite pieces and outfits on pedestals.',
  },
  {
    match: /\b(muse|lookbook model)\b/i,
    badge: 'Muse',
    body: 'Save your current look as this gallery’s model.',
  },
  {
    match: /\b(missions|brief|challenge|studio level|lv\.)\b/i,
    badge: 'Missions',
    body: 'Finish briefs and milestones to level up and earn packs.',
  },
  {
    match: /\b(catalog|archive|wishlist)\b/i,
    badge: 'Catalog',
    body: 'Browse every series and wishlist missing pieces.',
  },
  {
    match: /\b(design|restyle|dye|stamp|blueprint|atelier)\b/i,
    badge: 'Design',
    body: 'Recolor clothes or draft custom pieces.',
  },
  {
    match: /\b(hats|eyewear|tops|bottoms|dresses|full body|shoes|bags|jewelry|plushies|auras|trinkets)\b/i,
    badge: 'Slot',
    body: 'Filter by this slot. Tap × to clear it.',
  },
  {
    match: /\b(common|uncommon|rare|epic|mythic)\b/i,
    badge: 'Rarity',
    body: 'Higher rarity adds Style power and special finishes.',
  },
  {
    match: /\b(turn|rotate|front|3\/4|side|back)\b/i,
    badge: 'View',
    body: 'Rotate between Front, 3/4, Side, and Back.',
  },
  {
    match: /\b(zoom|pan)\b/i,
    badge: 'Zoom',
    body: 'Zoom in for face, makeup, and nail details.',
  },
  {
    match: /\b(theme|light|dark|settings|menu)\b/i,
    badge: 'Menu',
    body: 'Theme, sound, labels, and studio settings.',
  },
];

function cleanText(raw: string | null | undefined, maxLen = 72): string {
  if (!raw) return '';
  const compact = raw.replace(/\s+/g, ' ').trim();
  if (!compact) return '';
  if (compact.length <= maxLen) return compact;
  return `${compact.slice(0, maxLen - 1).trim()}…`;
}

function matchKnowledgeHint(text: string): { title?: string; badge: string; body: string } | null {
  for (const hint of GAME_KNOWLEDGE_HINTS) {
    if (hint.match.test(text)) {
      return hint;
    }
  }
  return null;
}

function extractInfoFromTarget(startEl: HTMLElement | null): {
  title: string;
  body: string;
  badge?: string;
  series?: string;
  meta?: string;
  anchor: HTMLElement;
  usePointerAnchor: boolean;
} | null {
  if (!startEl) return null;

  // Pass 1: Explicit rich data-info-* on target or nearest ancestor (highest priority)
  let el: HTMLElement | null = startEl;
  while (el && el !== document.body) {
    const infoTitle = el.getAttribute('data-info-title')?.trim();
    const infoBody = el.getAttribute('data-info-body')?.trim().replace(/\.{2,}/g, '.');
    const infoBadge = el.getAttribute('data-info-badge')?.trim() || undefined;
    const infoSeries = el.getAttribute('data-info-series')?.trim() || undefined;
    const infoMeta = el.getAttribute('data-info-meta')?.trim() || undefined;
    if (infoTitle || infoBody) {
      const rect = el.getBoundingClientRect();
      return {
        title: infoTitle || 'Info',
        body: infoBody || '',
        badge: infoBadge,
        series: infoSeries,
        meta: infoMeta,
        anchor: el,
        usePointerAnchor: rect.width > 280 || rect.height > 200,
      };
    }
    el = el.parentElement;
  }

  // Pass 2: Any element or ancestor with title / aria-label / img alt
  el = startEl;
  while (el && el !== document.body) {
    const rawTitle = el.getAttribute('title')?.trim();
    const rawAria = el.getAttribute('aria-label')?.trim();
    const rawAlt = el.tagName === 'IMG' ? el.getAttribute('alt')?.trim() : undefined;
    const labelText = rawTitle || rawAria || rawAlt;

    if (labelText && labelText.length >= 2) {
      const parts = labelText
        .split('·')
        .map((p) => p.trim())
        .filter(Boolean);
      const primaryTitle = cleanText(parts[0] || labelText, 48);
      const hint = matchKnowledgeHint(labelText);
      const rect = el.getBoundingClientRect();

      return {
        title: primaryTitle,
        badge: hint?.badge,
        body:
          parts.length > 1
            ? parts.slice(1).join(' · ')
            : hint
              ? hint.body
              : labelText,
        anchor: el,
        usePointerAnchor: rect.width > 280 || rect.height > 200,
      };
    }
    el = el.parentElement;
  }

  // Pass 3: Universal fallback
  el = startEl;
  let interactiveEl: HTMLElement | null = null;
  let cardEl: HTMLElement | null = null;
  let textEl: HTMLElement | null = null;

  while (el && el !== document.body) {
    const tag = el.tagName;
    if (!interactiveEl && (tag === 'BUTTON' || el.getAttribute('role') === 'button' || tag === 'A')) {
      interactiveEl = el;
    }
    if (
      !cardEl &&
      (tag === 'SECTION' ||
        tag === 'ARTICLE' ||
        tag === 'ASIDE' ||
        tag === 'HEADER' ||
        tag === 'NAV' ||
        (typeof el.className === 'string' &&
          /(rounded-2xl|rounded-3xl|cartoon-card|play-item-tile|boutique-sheen-card)/.test(
            el.className
          )))
    ) {
      cardEl = el;
    }
    if (!textEl && el.innerText && el.innerText.trim().length >= 2 && el.innerText.trim().length <= 160) {
      textEl = el;
    }
    el = el.parentElement;
  }

  const chosen = interactiveEl || textEl || cardEl || startEl;
  if (!chosen || chosen === document.body || chosen === document.documentElement) {
    return null;
  }

  const headingNode = chosen.querySelector('h1, h2, h3, h4, strong');
  const paraNode = chosen.querySelector('p');
  const headingText = cleanText(headingNode?.textContent, 52);
  const paraText = cleanText(paraNode?.textContent, 110);
  const rawOwnText = cleanText(chosen.innerText || chosen.textContent, 80);

  const displayTitle = headingText || rawOwnText || 'Curio & Crate';
  const combinedForMatch = `${displayTitle} ${paraText} ${rawOwnText}`;
  const hint = matchKnowledgeHint(combinedForMatch);
  const rect = chosen.getBoundingClientRect();

  if (hint) {
    return {
      title: displayTitle.length <= 44 ? displayTitle : hint.badge,
      badge: hint.badge,
      body: hint.body,
      anchor: chosen,
      usePointerAnchor: rect.width > 280 || rect.height > 200,
    };
  }

  if (interactiveEl) {
    const btnTitle = cleanText(interactiveEl.innerText || interactiveEl.textContent, 46) || 'Control';
    return {
      title: btnTitle,
      body: paraText && paraText !== btnTitle ? paraText : btnTitle,
      anchor: interactiveEl,
      usePointerAnchor: rect.width > 280 || rect.height > 200,
    };
  }

  if (headingText && paraText && paraText !== headingText) {
    return {
      title: headingText,
      body: paraText,
      anchor: chosen,
      usePointerAnchor: true,
    };
  }

  if (rawOwnText) {
    return {
      title: cleanText(rawOwnText, 44),
      body: cleanText(chosen.innerText || chosen.textContent, 110),
      anchor: chosen,
      usePointerAnchor: rect.width > 240 || rect.height > 160,
    };
  }

  return null;
}

/**
 * Universal "Press & Hold for Info" layer.
 * Strictly blocks click / pointerup / mouseup / touchend activation when holding to read
 * (even if the user holds for several seconds) and when tapping to dismiss the popover.
 */
export const LongPressInfoLayer: React.FC = () => {
  const [popup, setPopup] = useState<HoldInfoPopup | null>(null);
  const [charging, setCharging] = useState<HoldChargingState | null>(null);

  const popupOpenRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const chargeTimerRef = useRef<number | null>(null);
  const suppressResetTimerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const holdTriggeredRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const activePointersRef = useRef<Set<number>>(new Set());
  const multiTouchGestureRef = useRef(false);

  useEffect(() => {
    popupOpenRef.current = Boolean(popup);
  }, [popup]);

  useEffect(() => {
    const clearTimers = () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (chargeTimerRef.current !== null) {
        window.clearTimeout(chargeTimerRef.current);
        chargeTimerRef.current = null;
      }
      setCharging(null);
    };

    const armSuppressCleanup = () => {
      if (suppressResetTimerRef.current !== null) {
        window.clearTimeout(suppressResetTimerRef.current);
      }
      // Clear only AFTER pointer release + click synthesis window (450ms)
      suppressResetTimerRef.current = window.setTimeout(() => {
        suppressNextClickRef.current = false;
        suppressResetTimerRef.current = null;
      }, 450);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button && e.button !== 0) return;

      activePointersRef.current.add(e.pointerId);

      // Multi-touch (e.g. pinch-to-zoom) immediately cancels any long-press info hold
      if (activePointersRef.current.size > 1) {
        multiTouchGestureRef.current = true;
        clearTimers();
        startPosRef.current = null;
        return;
      }

      if (multiTouchGestureRef.current) return;

      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Let the open info card handle its own close button cleanly
      if (target.closest('[data-hold-info-card="true"]')) return;

      // If an info popup is currently open, this tap ONLY dismisses it — never presses a button underneath!
      if (popupOpenRef.current) {
        clearTimers();
        startPosRef.current = null;
        holdTriggeredRef.current = false;
        suppressNextClickRef.current = true;
        setPopup(null);
        e.preventDefault();
        e.stopPropagation();
        armSuppressCleanup();
        return;
      }

      // Keep text inputs, sliders, and explicitly opted-out drag/zoom controls free
      if (
        target.closest('input, textarea, select') ||
        target.closest('[data-no-hold-info="true"]')
      ) {
        return;
      }

      const info = extractInfoFromTarget(target);
      if (!info) return;

      const downX = e.clientX;
      const downY = e.clientY;
      startPosRef.current = { x: downX, y: downY };
      holdTriggeredRef.current = false;
      suppressNextClickRef.current = false;
      if (suppressResetTimerRef.current !== null) {
        window.clearTimeout(suppressResetTimerRef.current);
        suppressResetTimerRef.current = null;
      }

      chargeTimerRef.current = window.setTimeout(() => {
        if (activePointersRef.current.size > 1 || multiTouchGestureRef.current) return;
        setCharging({ x: downX, y: downY });
      }, CHARGE_RING_DELAY_MS);

      holdTimerRef.current = window.setTimeout(() => {
        if (activePointersRef.current.size > 1 || multiTouchGestureRef.current) {
          clearTimers();
          return;
        }
        clearTimers();
        holdTriggeredRef.current = true;
        // Keep click suppression locked for as long as the user holds down!
        suppressNextClickRef.current = true;
        soundEngine.playClick();

        const rect = info.anchor.getBoundingClientRect();
        const anchorX = info.usePointerAnchor ? downX : rect.left + rect.width / 2;
        const anchorY = info.usePointerAnchor ? downY - 12 : rect.top;

        setPopup({
          title: info.title,
          body: info.body,
          badge: info.badge,
          series: info.series,
          meta: info.meta,
          x: anchorX,
          y: anchorY,
        });
      }, HOLD_DELAY_MS);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (activePointersRef.current.size > 1 || multiTouchGestureRef.current) {
        clearTimers();
        startPosRef.current = null;
        return;
      }
      if (!startPosRef.current) return;
      const dx = Math.abs(e.clientX - startPosRef.current.x);
      const dy = Math.abs(e.clientY - startPosRef.current.y);
      if (dx > MOVE_CANCEL_PX || dy > MOVE_CANCEL_PX) {
        clearTimers();
        startPosRef.current = null;
      }
    };

    const handlePointerUpOrCancel = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size === 0) {
        multiTouchGestureRef.current = false;
      }
      clearTimers();
      startPosRef.current = null;
      if (holdTriggeredRef.current || suppressNextClickRef.current) {
        holdTriggeredRef.current = false;
        suppressNextClickRef.current = true;
        // Stop pointerup from activating hold-sensitive controls & keep click suppressed until synthesized click fires
        e.preventDefault();
        e.stopPropagation();
        armSuppressCleanup();
      }
    };

    const handleMouseOrTouchEndCapture = (e: Event) => {
      if (holdTriggeredRef.current || suppressNextClickRef.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const handleClickCapture = (e: MouseEvent) => {
      if (holdTriggeredRef.current || suppressNextClickRef.current) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        suppressNextClickRef.current = false;
        holdTriggeredRef.current = false;
        if (suppressResetTimerRef.current !== null) {
          window.clearTimeout(suppressResetTimerRef.current);
          suppressResetTimerRef.current = null;
        }
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('input, textarea, select')) return;
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopup(null);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, { capture: true, passive: false });
    window.addEventListener('pointermove', handlePointerMove, { capture: true, passive: true });
    window.addEventListener('pointerup', handlePointerUpOrCancel, { capture: true, passive: false });
    window.addEventListener('pointercancel', handlePointerUpOrCancel, { capture: true, passive: false });
    window.addEventListener('mouseup', handleMouseOrTouchEndCapture, { capture: true, passive: false });
    window.addEventListener('touchend', handleMouseOrTouchEndCapture, { capture: true, passive: false });
    window.addEventListener('click', handleClickCapture, { capture: true });
    window.addEventListener('contextmenu', handleContextMenu, { capture: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimers();
      if (suppressResetTimerRef.current !== null) {
        window.clearTimeout(suppressResetTimerRef.current);
      }
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('pointermove', handlePointerMove, { capture: true });
      window.removeEventListener('pointerup', handlePointerUpOrCancel, { capture: true });
      window.removeEventListener('pointercancel', handlePointerUpOrCancel, { capture: true });
      window.removeEventListener('mouseup', handleMouseOrTouchEndCapture, { capture: true });
      window.removeEventListener('touchend', handleMouseOrTouchEndCapture, { capture: true });
      window.removeEventListener('click', handleClickCapture, { capture: true });
      window.removeEventListener('contextmenu', handleContextMenu, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!charging && !popup) return null;

  const vw =
    typeof window !== 'undefined'
      ? (window.visualViewport?.width ?? window.innerWidth)
      : 390;
  const vh =
    typeof window !== 'undefined'
      ? (window.visualViewport?.height ?? window.innerHeight)
      : 800;
  const cardWidth = Math.min(248, vw - 24);
  const clampedLeft = popup
    ? Math.max(12, Math.min(vw - cardWidth - 12, popup.x - cardWidth / 2))
    : 12;
  const showBelow = popup ? popup.y < 210 : false;
  const clampedTop = popup
    ? showBelow
      ? Math.min(vh - 180, Math.max(66, popup.y + 32))
      : Math.min(vh - 104, Math.max(180, popup.y - 12))
    : 66;

  const content = (
    <>
      {charging && !popup && (
        <div
          className="pointer-events-none fixed z-[140]"
          style={{ left: charging.x, top: charging.y }}
          aria-hidden="true"
        >
          <span className="block h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--accent)] bg-[var(--accent)]/15 animate-ping" />
        </div>
      )}

      {popup && (
        <div
          data-hold-info-card="true"
          role="dialog"
          aria-label={popup.title}
          className="fixed z-[145] animate-equip-bounce rounded-2xl border-2 border-[var(--accent)] bg-[var(--bg-card)]/98 p-3 shadow-2xl backdrop-blur-md"
          style={{
            width: cardWidth,
            left: clampedLeft,
            top: clampedTop,
            transform: showBelow ? 'translateY(0)' : 'translateY(-100%)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                <Info className="h-3 w-3" />
              </span>
              <h4 className="font-display truncate text-xs font-black text-[var(--text-ink)]">
                {popup.title}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setPopup(null)}
              aria-label="Close info"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-ink)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>

          {(popup.badge || popup.series) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {popup.badge && (
                <span className="inline-block rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-ink)]">
                  {popup.badge}
                </span>
              )}
              {popup.series && (
                <span className="inline-block rounded-md border border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-ink)]">
                  {popup.series}
                </span>
              )}
            </div>
          )}

          {popup.meta && (
            <p className="mt-1.5 font-mono-num text-[10px] font-bold text-[var(--text-ink)]/85">
              {popup.meta}
            </p>
          )}

          {popup.body && popup.body !== popup.title && (
            <p className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">
              {popup.body}
            </p>
          )}
        </div>
      )}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
