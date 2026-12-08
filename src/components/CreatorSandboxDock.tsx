import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  Crosshair,
  Gem,
  Highlighter,
  History,
  MousePointerClick,
  RotateCcw,
  Save,
  Scissors,
  Sparkles,
  SquareDashedMousePointer,
  Ticket,
  Trash2,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';
import { soundEngine } from '../game/soundEngine';

export interface HighlightAnnotation {
  id: string;
  screen: string;
  mode: 'element' | 'box';
  label: string;
  selector: string;
  note: string;
  rect: { left: number; top: number; width: number; height: number };
  viewportPct: { x: number; y: number; w: number; h: number };
}

interface CreatorSandboxDockProps {
  currentScreenLabel: string;
  currentLevel: number;
  hasSnapshot: boolean;
  onJumpToLevel: (targetLevel: number, triggerCelebration: boolean) => void;
  onAddResources: (delta: {
    coins?: number;
    gems?: number;
    vouchers?: number;
    threadButtons?: number;
    allSkillsXp?: number;
  }) => void;
  onSpawnDustyGem: () => void;
  onSpawnFixerUpper: () => void;
  onSpawnMythicPiece: () => void;
  onSaveSnapshot: () => void;
  onRestoreSnapshot: () => void;
}

type DockTab = 'highlight' | 'sandbox';
type CaptureTool = 'off' | 'element' | 'box';

function describeDomElement(el: HTMLElement): { selector: string; label: string } {
  const tag = el.tagName.toLowerCase();
  const idPart = el.id ? `#${el.id}` : '';
  const aria = el.getAttribute('aria-label')?.trim();
  const role = el.getAttribute('role')?.trim();
  const textSample = (el.innerText || el.textContent || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 38);

  const classes =
    typeof el.className === 'string'
      ? el.className
          .split(/\s+/)
          .filter((c) => c && !c.includes(':') && !c.includes('[') && c.length < 24)
          .slice(0, 2)
          .map((c) => `.${c}`)
          .join('')
      : '';

  const selector = `${tag}${idPart}${classes}` || tag;
  const label = aria
    ? `${tag} "${aria}"`
    : textSample
      ? `${tag} "${textSample}${textSample.length >= 38 ? '…' : ''}"`
      : role
        ? `${tag}[role=${role}]`
        : selector;

  return { selector, label };
}

export const CreatorSandboxDock: React.FC<CreatorSandboxDockProps> = ({
  currentScreenLabel,
  currentLevel,
  hasSnapshot,
  onJumpToLevel,
  onAddResources,
  onSpawnDustyGem,
  onSpawnFixerUpper,
  onSpawnMythicPiece,
  onSaveSnapshot,
  onRestoreSnapshot,
}) => {
  const {
    creatorModeEnabled,
    setCreatorModeEnabled,
    appTheme,
    viewMode,
    showDetailText,
  } = useDisplayPrefs();

  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('highlight');
  const [captureTool, setCaptureTool] = useState<CaptureTool>('off');
  const [showPins, setShowPins] = useState(true);
  const [annotations, setAnnotations] = useState<HighlightAnnotation[]>([]);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [sandboxToast, setSandboxToast] = useState<string | null>(null);

  // Hover preview state for Pick Element
  const [hoverRect, setHoverRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    label: string;
    selector: string;
  } | null>(null);

  // Drag box state for Draw Box
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  // Pending note composer modal
  const [pendingCapture, setPendingCapture] = useState<{
    mode: 'element' | 'box';
    label: string;
    selector: string;
    rect: { left: number; top: number; width: number; height: number };
  } | null>(null);
  const [draftNote, setDraftNote] = useState('');

  const flashToast = useCallback((msg: string) => {
    setSandboxToast(msg);
  }, []);

  useEffect(() => {
    if (!sandboxToast) return;
    const t = window.setTimeout(() => setSandboxToast(null), 1800);
    return () => window.clearTimeout(t);
  }, [sandboxToast]);

  useEffect(() => {
    if (!copiedBrief) return;
    const t = window.setTimeout(() => setCopiedBrief(false), 2200);
    return () => window.clearTimeout(t);
  }, [copiedBrief]);

  // Escape exits active highlight capture
  useEffect(() => {
    if (captureTool === 'off' && !pendingCapture) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCaptureTool('off');
        setHoverRect(null);
        setDragRect(null);
        setPendingCapture(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [captureTool, pendingCapture]);

  // Live element picker listeners
  useEffect(() => {
    if (captureTool !== 'element' || pendingCapture) {
      setHoverRect(null);
      return;
    }

    const handleMove = (e: PointerEvent) => {
      const target = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      if (!target || target.closest('[data-creator-dock="true"]')) {
        setHoverRect(null);
        return;
      }
      const r = target.getBoundingClientRect();
      if (r.width < 6 || r.height < 6) return;
      const meta = describeDomElement(target);
      setHoverRect({
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
        label: meta.label,
        selector: meta.selector,
      });
    };

    const handleClick = (e: MouseEvent) => {
      const target = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      if (!target || target.closest('[data-creator-dock="true"]')) return;
      e.preventDefault();
      e.stopPropagation();
      const r = target.getBoundingClientRect();
      const meta = describeDomElement(target);
      soundEngine.playPop();
      setCaptureTool('off');
      setHoverRect(null);
      setDraftNote('');
      setPendingCapture({
        mode: 'element',
        label: meta.label,
        selector: meta.selector,
        rect: {
          left: Math.round(r.left),
          top: Math.round(r.top),
          width: Math.round(r.width),
          height: Math.round(r.height),
        },
      });
    };

    window.addEventListener('pointermove', handleMove, true);
    window.addEventListener('click', handleClick, true);
    return () => {
      window.removeEventListener('pointermove', handleMove, true);
      window.removeEventListener('click', handleClick, true);
    };
  }, [captureTool, pendingCapture]);

  if (!creatorModeEnabled) return null;

  const commitAnnotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingCapture) return;
    const note = draftNote.trim() || 'Adjust this area';
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const { rect } = pendingCapture;
    const nextItem: HighlightAnnotation = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      screen: currentScreenLabel,
      mode: pendingCapture.mode,
      label: pendingCapture.label,
      selector: pendingCapture.selector,
      note,
      rect,
      viewportPct: {
        x: Math.round((rect.left / vw) * 100),
        y: Math.round((rect.top / vh) * 100),
        w: Math.round((rect.width / vw) * 100),
        h: Math.round((rect.height / vh) * 100),
      },
    };
    soundEngine.playCoin();
    setAnnotations((prev) => [...prev, nextItem]);
    setPendingCapture(null);
    setDraftNote('');
    setExpanded(true);
    setActiveTab('highlight');
    setShowPins(true);
  };

  const buildChangeBrief = () => {
    const header = [
      `## UI Change Brief — Curio & Crate`,
      `- Active Screen: ${currentScreenLabel} (Lv.${currentLevel})`,
      `- Theme: ${appTheme} · View: ${viewMode} · Detail Text: ${showDetailText ? 'On' : 'Visual-Minimal'}`,
      ``,
    ];
    const items = annotations.map((a, idx) => {
      const region = `x:${a.viewportPct.x}% y:${a.viewportPct.y}% (${a.viewportPct.w}%×${a.viewportPct.h}%)`;
      return `${idx + 1}. [${a.screen}] ${a.label} (\`${a.selector}\`, ${region})\n   Change requested: ${a.note}`;
    });
    return [...header, ...items].join('\n');
  };

  const handleCopyBrief = async () => {
    if (annotations.length === 0) return;
    const text = buildChangeBrief();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    soundEngine.playPop();
    setCopiedBrief(true);
    flashToast('Change Brief copied!');
  };

  const screenAnnotations = annotations.filter((a) => a.screen === currentScreenLabel);

  return (
    <>
      {/* Live Hover Frame during Pick Element */}
      {captureTool === 'element' && hoverRect && (
        <div
          className="pointer-events-none fixed z-[70] rounded-lg border-2 border-[#C85A82] bg-[#C85A82]/14 shadow-[0_0_0_2px_rgba(255,255,255,0.65)] transition-all duration-75"
          style={{
            left: hoverRect.left,
            top: hoverRect.top,
            width: hoverRect.width,
            height: hoverRect.height,
          }}
        >
          <span className="absolute -top-6 left-0 max-w-[260px] truncate rounded-md bg-[#1F1D24] px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
            {hoverRect.label}
          </span>
        </div>
      )}

      {/* Draw Box Full-Screen Interactive Layer */}
      {captureTool === 'box' && !pendingCapture && (
        <div
          data-creator-dock="true"
          className="fixed inset-0 z-[70] cursor-crosshair bg-black/15"
          onPointerDown={(e) => {
            dragStartRef.current = { x: e.clientX, y: e.clientY };
            setDragRect({ left: e.clientX, top: e.clientY, width: 0, height: 0 });
          }}
          onPointerMove={(e) => {
            if (!dragStartRef.current) return;
            const sx = dragStartRef.current.x;
            const sy = dragStartRef.current.y;
            setDragRect({
              left: Math.min(sx, e.clientX),
              top: Math.min(sy, e.clientY),
              width: Math.abs(e.clientX - sx),
              height: Math.abs(e.clientY - sy),
            });
          }}
          onPointerUp={() => {
            if (!dragStartRef.current || !dragRect) {
              dragStartRef.current = null;
              return;
            }
            const rect = {
              left: Math.round(dragRect.left),
              top: Math.round(dragRect.top),
              width: Math.max(24, Math.round(dragRect.width)),
              height: Math.max(24, Math.round(dragRect.height)),
            };
            dragStartRef.current = null;
            setDragRect(null);
            setCaptureTool('off');
            soundEngine.playPop();
            setDraftNote('');
            setPendingCapture({
              mode: 'box',
              label: `Custom Region (${rect.width}×${rect.height}px)`,
              selector: 'viewport-region',
              rect,
            });
          }}
        >
          <div className="pointer-events-none fixed left-1/2 top-4 -translate-x-1/2 rounded-full bg-[#1F1D24] px-4 py-1.5 text-xs font-bold text-white shadow-xl">
            Drag to highlight any area · Esc to cancel
          </div>
          {dragRect && (
            <div
              className="pointer-events-none fixed rounded-lg border-2 border-dashed border-[#C85A82] bg-[#C85A82]/20"
              style={{
                left: dragRect.left,
                top: dragRect.top,
                width: dragRect.width,
                height: dragRect.height,
              }}
            />
          )}
        </div>
      )}

      {/* Element Picker Top Hint Banner */}
      {captureTool === 'element' && !pendingCapture && (
        <div
          data-creator-dock="true"
          className="fixed left-1/2 top-3 z-[75] flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1F1D24] px-4 py-1.5 text-xs font-bold text-white shadow-xl"
        >
          <MousePointerClick className="h-3.5 w-3.5 text-[#F4A6C1]" />
          <span>Click any element to highlight</span>
          <button
            type="button"
            onClick={() => setCaptureTool('off')}
            className="ml-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] hover:bg-white/25"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Saved Screen Pins Overlay for Current Screen */}
      {showPins &&
        captureTool === 'off' &&
        screenAnnotations.map((pin) => {
          const globalIdx = annotations.findIndex((a) => a.id === pin.id) + 1;
          return (
            <div
              key={pin.id}
              data-creator-dock="true"
              className="pointer-events-none fixed z-[48] rounded-lg border-2 border-[#C85A82]/85 bg-[#C85A82]/10"
              style={{
                left: pin.rect.left,
                top: pin.rect.top,
                width: pin.rect.width,
                height: pin.rect.height,
              }}
            >
              <span className="absolute -left-2.5 -top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#C85A82] font-mono-num text-[10px] font-black text-white shadow-md">
                {globalIdx}
              </span>
            </div>
          );
        })}

      {/* Inline Note Composer Modal after Capture */}
      {pendingCapture && (
        <div
          data-creator-dock="true"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setPendingCapture(null)}
        >
          <form
            onSubmit={commitAnnotation}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Highlighter className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate font-display text-sm font-black text-[var(--text-ink)]">
                  What should change here?
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPendingCapture(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--bg-muted)] text-[var(--text-muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-2 rounded-lg bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
              <span className="font-extrabold text-[var(--text-ink)]">[{currentScreenLabel}]</span>{' '}
              {pendingCapture.label}
            </div>

            <textarea
              autoFocus
              rows={3}
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="e.g. Make this card bigger, move button left, brighten colors..."
              className="mt-2.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 text-xs font-medium text-[var(--text-ink)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
            />

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingCapture(null)}
                className="rounded-xl bg-[var(--bg-muted)] px-3 py-1.5 text-xs font-bold text-[var(--text-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--accent-contrast)] shadow-xs"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Add Pin</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Creator Sandbox & Highlighter Dock */}
      <div
        data-creator-dock="true"
        className="fixed bottom-4 left-3.5 z-[60] flex flex-col items-start"
      >
        {expanded && (
          <div className="mb-2 w-[292px] max-w-[calc(100vw-28px)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3 py-2">
              <div className="flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span className="font-display text-xs font-black text-[var(--text-ink)]">
                  Creator Sandbox
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Minimize sandbox"
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text-ink)]"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCaptureTool('off');
                    setCreatorModeEnabled(false);
                  }}
                  title="Turn off Creator Mode"
                  aria-label="Turn off Creator Mode"
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('highlight')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-extrabold transition-colors ${
                  activeTab === 'highlight'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                <Highlighter className="h-3.5 w-3.5" />
                <span>Highlight ({annotations.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sandbox')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-extrabold transition-colors ${
                  activeTab === 'sandbox'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>God Mode</span>
              </button>
            </div>

            {sandboxToast && (
              <div className="border-b border-[var(--border-hairline)] bg-[var(--accent-soft)] px-3 py-1 text-center text-[11px] font-bold text-[var(--accent-ink)]">
                {sandboxToast}
              </div>
            )}

            {/* HIGHLIGHT SCREEN TAB */}
            {activeTab === 'highlight' && (
              <div className="space-y-2.5 p-3">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setCaptureTool(captureTool === 'element' ? 'off' : 'element');
                      setExpanded(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-extrabold transition-colors ${
                      captureTool === 'element'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[var(--accent-primary)]'
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>Pick Element</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setCaptureTool(captureTool === 'box' ? 'off' : 'box');
                      setExpanded(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-extrabold transition-colors ${
                      captureTool === 'box'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[var(--accent-primary)]'
                    }`}
                  >
                    <SquareDashedMousePointer className="h-3.5 w-3.5" />
                    <span>Draw Box</span>
                  </button>
                </div>

                {/* Notes List */}
                {annotations.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-center text-[11px] font-medium text-[var(--text-muted)]">
                    Highlight any spot on screen, leave a note, then copy your brief to paste in chat.
                  </div>
                ) : (
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
                    {annotations.map((ann, idx) => (
                      <div
                        key={ann.id}
                        className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] font-mono-num text-[9px] font-black text-[var(--accent-contrast)]">
                              {idx + 1}
                            </span>
                            <span className="truncate text-[10px] font-extrabold text-[var(--text-ink)]">
                              {ann.screen} · {ann.label}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">
                            {ann.note}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setAnnotations((prev) => prev.filter((a) => a.id !== ann.id))
                          }
                          aria-label="Remove note"
                          className="shrink-0 rounded-md p-1 text-[var(--text-subtle)] hover:text-rose-500"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Copy & Pin Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={annotations.length === 0}
                    onClick={handleCopyBrief}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] py-2 text-xs font-extrabold text-[var(--accent-contrast)] shadow-xs transition-opacity disabled:opacity-40"
                  >
                    {copiedBrief ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied Brief!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Change Brief</span>
                      </>
                    )}
                  </button>
                  {annotations.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowPins((p) => !p)}
                        title={showPins ? 'Hide pins on screen' : 'Show pins on screen'}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-[10px] font-bold text-[var(--text-muted)]"
                      >
                        {showPins ? 'Pins On' : 'Pins Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnnotations([])}
                        title="Clear all notes"
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* GOD MODE SANDBOX TAB */}
            {activeTab === 'sandbox' && (
              <div className="space-y-2.5 p-3">
                {/* Jump Level 1-7 */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    <span>Jump Level</span>
                    <span className="font-mono-num text-[var(--accent-ink)]">Now Lv.{currentLevel}</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {[1, 2, 3, 4, 5, 6, 7].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          soundEngine.playPop();
                          onJumpToLevel(lvl, lvl > currentLevel);
                          flashToast(`Jumped to Level ${lvl}`);
                        }}
                        className={`rounded-lg py-1.5 font-mono-num text-xs font-black transition-colors ${
                          currentLevel === lvl
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Instant Resources */}
                <div>
                  <div className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    Resources &amp; Skills
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playCoin();
                        onAddResources({ coins: 1000 });
                        flashToast('+1,000 Coins');
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 text-[11px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                    >
                      <Coins className="h-3.5 w-3.5 text-[#D97706]" />
                      <span>+1,000c</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playCoin();
                        onAddResources({ vouchers: 15 });
                        flashToast('+15 Vouchers');
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 text-[11px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                    >
                      <Ticket className="h-3.5 w-3.5 text-[#DB2777]" />
                      <span>+15 Vouchers</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playCoin();
                        onAddResources({ gems: 15 });
                        flashToast('+15 Gems');
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 text-[11px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                    >
                      <Gem className="h-3.5 w-3.5 text-[#7C3AED]" />
                      <span>+15 Gems</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playCoin();
                        onAddResources({ threadButtons: 30 });
                        flashToast('+30 Thread');
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 text-[11px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                    >
                      <Scissors className="h-3.5 w-3.5 text-[#0D9488]" />
                      <span>+30 Thread</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playForge();
                      onAddResources({ allSkillsXp: 100 });
                      flashToast('+100 All Maker Skills');
                    }}
                    className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 text-[11px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>+100 XP All 4 Maker Skills</span>
                  </button>
                </div>

                {/* Tactile Spawners */}
                <div>
                  <div className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    Spawn &amp; Test
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onSpawnDustyGem();
                        setExpanded(false);
                      }}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-1.5 text-[10px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                    >
                      Dusty Gem
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onSpawnFixerUpper();
                        setExpanded(false);
                      }}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-1.5 text-[10px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                    >
                      Fixer-Up
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playReveal('mythic');
                        onSpawnMythicPiece();
                        flashToast('Spawned Mythic Piece!');
                      }}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-1.5 text-[10px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                    >
                      Mythic ✦
                    </button>
                  </div>
                </div>

                {/* Safe Save Snapshot */}
                <div className="flex items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onSaveSnapshot();
                      flashToast('Backup Snapshot saved');
                    }}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--bg-muted)] py-1.5 text-[11px] font-bold text-[var(--text-ink)] hover:bg-[var(--accent-soft)]"
                  >
                    <Save className="h-3 w-3" />
                    <span>Save Backup</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasSnapshot}
                    onClick={() => {
                      soundEngine.playPop();
                      onRestoreSnapshot();
                      flashToast('Backup restored');
                    }}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--bg-muted)] py-1.5 text-[11px] font-bold text-[var(--text-ink)] hover:bg-[var(--accent-soft)] disabled:opacity-40"
                  >
                    <History className="h-3 w-3" />
                    <span>Restore</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Collapsed Floating Pill */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setExpanded((prev) => !prev);
            }}
            className="flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/95 px-3 py-2 text-xs font-extrabold text-[var(--text-ink)] shadow-xl backdrop-blur-md transition-transform hover:scale-[1.03]"
          >
            <Wrench className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Creator</span>
            {annotations.length > 0 && (
              <span className="rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 font-mono-num text-[10px] font-black text-[var(--accent-contrast)]">
                {annotations.length}
              </span>
            )}
            {expanded ? (
              <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
            ) : (
              <ChevronUp className="h-3 w-3 text-[var(--text-muted)]" />
            )}
          </button>

          {!expanded && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setCaptureTool(captureTool === 'element' ? 'off' : 'element');
              }}
              title="Quick Highlight Screen"
              aria-label="Quick Highlight Screen"
              className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-xl backdrop-blur-md transition-transform hover:scale-105 ${
                captureTool !== 'off'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)]/95 text-[var(--accent-primary)]'
              }`}
            >
              {captureTool !== 'off' ? (
                <RotateCcw className="h-3.5 w-3.5" />
              ) : (
                <Highlighter className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    </>
  );
};
