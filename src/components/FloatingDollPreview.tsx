import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { soundEngine } from '../game/soundEngine';
import { getStudioBackdrop } from '../game/studioBackdrops';
import { Avatar3DStageHandle } from './Avatar3DStage';
import { FittingRoomPanel } from './FittingRoomPanel';
import { HighrisePaperDoll } from './HighrisePaperDoll';
import { GameIcon } from './GameIcon';

type FittingRoomPanelProps = React.ComponentProps<typeof FittingRoomPanel>;

interface FloatingDollPreviewProps extends Omit<FittingRoomPanelProps, 'compactCloset' | 'expandedOverlay'> {
  equippedCount: number;
  orderReady: boolean;
  onGoToCloset: () => void;
}

export const FloatingDollPreview: React.FC<FloatingDollPreviewProps> = ({
  equippedCount,
  orderReady,
  onGoToCloset,
  stageRef,
  ...fittingRoomProps
}) => {
  const [expanded, setExpanded] = useState(false);
  const miniSvgRef = useRef<SVGSVGElement | null>(null);
  const modalStageRef = useRef<Avatar3DStageHandle | null>(null);

  const activeBackdrop = getStudioBackdrop(fittingRoomProps.roomTheme);

  // Keep RunwayHubView snapshot capture working whether floating preview is collapsed or expanded
  useImperativeHandle(
    stageRef,
    () => ({
      setCameraPreset: (preset) => {
        modalStageRef.current?.setCameraPreset(preset);
      },
      captureSnapshot: () => {
        if (expanded && modalStageRef.current) {
          return modalStageRef.current.captureSnapshot();
        }
        const svgEl = miniSvgRef.current;
        if (!svgEl) return null;
        try {
          const clone = svgEl.cloneNode(true) as SVGSVGElement;
          clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
          clone.setAttribute('width', '960');
          clone.setAttribute('height', '984');
          const serialized = new XMLSerializer().serializeToString(clone);
          return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
        } catch {
          return null;
        }
      },
    }),
    [expanded]
  );

  useEffect(() => {
    if (!expanded) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [expanded]);

  return (
    <>
      {/* Minimal Floating Portrait Medallion (Playful Tactile Spring) */}
      {!expanded && (
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            setExpanded(true);
          }}
          aria-label="Open fitting room"
          title="Fitting room"
          className="play-btn-soft fixed bottom-16 md:bottom-4 right-3 z-30 h-14 w-14 overflow-hidden rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-card)]/95 p-0.5 backdrop-blur-md hover:border-[var(--accent)] hover:-rotate-3 hover:scale-110 active:scale-95"
        >
          {orderReady && (
            <span
              className="absolute right-1 top-1 z-20 h-2.5 w-2.5 rounded-full bg-[#16A34A] ring-2 ring-white"
              title="Goal ready"
            />
          )}

          <div
            data-true-color="true"
            className="item-true-color relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl bg-[#FAF6F8]"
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
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
                style={{ filter: activeBackdrop.imageFilter ?? 'none' }}
              />
            )}
            <div className="relative z-10 h-full w-full pointer-events-none">
              <HighrisePaperDoll
                svgRef={miniSvgRef}
                look={fittingRoomProps.avatarLook}
                equipped={fittingRoomProps.equipped}
                inventory={fittingRoomProps.inventory}
                equippedWigId={fittingRoomProps.equippedWigId}
                angle="threeQuarter"
                layerOrder={fittingRoomProps.layerOrder}
                activeCodexAuraId={fittingRoomProps.activeCodexAuraId}
                catalogVersion={fittingRoomProps.catalogVersion}
              />
            </div>
          </div>
        </button>
      )}

      {/* Expanded Fitting Room Modal */}
      {expanded && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-2.5 sm:p-4 backdrop-blur-xs"
          onClick={() => setExpanded(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Fitting room preview"
            className="animate-equip-bounce flex w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setExpanded(false);
                  }}
                  aria-label="Back"
                  title="Back"
                  className="play-btn-soft flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-2 min-w-0">
                  <GameIcon name="salon" size={18} />
                  {fittingRoomProps.avatarName?.trim() && (
                    <h2 className="font-display text-sm font-black text-[var(--text-ink)]">
                      {fittingRoomProps.avatarName.trim()}
                    </h2>
                  )}
                  <span className="flex items-center gap-1 font-mono-num text-xs font-bold text-[var(--text-muted)]">
                    <GameIcon name="dress" size={14} />
                    <span>{equippedCount}</span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setExpanded(false);
                    onGoToCloset();
                  }}
                  aria-label="Closet"
                  title="Closet"
                  className="play-chip flex h-8 w-10 items-center justify-center rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] cursor-pointer"
                >
                  <GameIcon name="dress" size={20} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setExpanded(false);
                  }}
                  aria-label="Close fitting room"
                  className="play-icon-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text-ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="bg-[var(--bg-canvas)] p-2">
              <FittingRoomPanel
                {...fittingRoomProps}
                stageRef={modalStageRef}
                expandedOverlay
                onSelectSlotShortcut={(slot) => {
                  setExpanded(false);
                  fittingRoomProps.onSelectSlotShortcut(slot);
                }}
                onOpenWigSalon={() => {
                  setExpanded(false);
                  fittingRoomProps.onOpenWigSalon();
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
