import React, { useEffect, useState } from 'react';
import {
  Archive,
  BookOpenText,
  Check,
  Grid2x2,
  Grid3x3,
  HelpCircle,
  LayoutGrid,
  Moon,
  Paintbrush,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Table2,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/soundEngine';
import {
  APP_THEMES,
  BrowseViewMode,
  useDisplayPrefs,
} from '../context/DisplayPrefsContext';

export type NavDestinationId = 'dress' | 'missions' | 'curate' | 'catalog' | 'design';

interface NavigationDrawerProps {
  open: boolean;
  discoveredCount: number;
  totalCatalogCount: number;
  curatedCollectionsCount: number;
  curatedItemsCount: number;
  studioLevel?: number;
  studioLevelTitle?: string;
  studioLevelProgressPct?: number;
  showItemNames: boolean;
  soundEnabled: boolean;
  avatarName?: string;
  onRenameAvatar?: (nextName: string) => void;
  onReplayTutorial?: () => void;
  onClose: () => void;
  onOpenCollections: () => void;
  onOpenCabinet?: () => void;
  onOpenMissions?: () => void;
  onToggleItemNames: () => void;
  onToggleSound: () => void;
  onOpenGuide: () => void;
  onResetGame: () => void;
}

const VIEW_MODES: { id: BrowseViewMode; label: string; icon: React.ReactNode }[] = [
  { id: 'grid', label: 'Grid', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
  { id: 'gallery', label: 'Gallery', icon: <Grid2x2 className="h-3.5 w-3.5" /> },
  { id: 'compact', label: 'Rack', icon: <Grid3x3 className="h-3.5 w-3.5" /> },
];

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  open,
  discoveredCount,
  totalCatalogCount,
  curatedCollectionsCount,
  curatedItemsCount,
  studioLevel = 1,
  studioLevelTitle = 'Empty Closet Debut',
  studioLevelProgressPct = 0,
  showItemNames,
  soundEnabled,
  avatarName = '',
  onRenameAvatar,
  onReplayTutorial,
  onClose,
  onOpenCollections,
  onOpenCabinet,
  onOpenMissions,
  onToggleItemNames,
  onToggleSound,
  onOpenGuide,
  onResetGame,
}) => {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [draftName, setDraftName] = useState(avatarName);

  useEffect(() => {
    setDraftName(avatarName);
  }, [avatarName, open]);

  const {
    appTheme,
    setAppTheme,
    isDarkTheme,
    toggleZenDark,
    viewMode,
    setViewMode,
    showDetailText,
    toggleDetailText,
    autoPaintEnabled,
    toggleAutoPaint,
  } = useDisplayPrefs();

  useEffect(() => {
    if (!open) {
      setConfirmRestart(false);
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const lightThemes = APP_THEMES.filter((t) => !t.isDark);
  const darkThemes = APP_THEMES.filter((t) => t.isDark);
  const collectionPct = Math.round((discoveredCount / Math.max(1, totalCatalogCount)) * 100);

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-200 ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!open}
    >
      {/* Subtle Dimmed Scrim */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Lightweight Right Slide-Over Settings & Appearance Sheet */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Settings and appearance"
        className={`relative flex h-full w-[288px] max-w-[86vw] flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-ink)] shadow-xl transition-transform duration-200 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Minimal Icon Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
          <span className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-[var(--text-ink)]">
            <span aria-hidden="true">⚙️</span>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                toggleZenDark();
              }}
              title={isDarkTheme ? 'Light Theme' : 'Dark Theme'}
              aria-label={isDarkTheme ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-ink)] transition-colors"
            >
              {isDarkTheme ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--accent)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              aria-label="Close settings"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-ink)] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Clean Flat Visual Sections */}
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
          {/* Avatar Nameplate Quick Edit */}
          {onRenameAvatar && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleaned = draftName.trim();
                if (!cleaned) return;
                soundEngine.playPop();
                onRenameAvatar(cleaned);
              }}
              className="px-4 py-3"
            >
              <div className="flex items-center gap-1.5">
                <UserRound className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <input
                  type="text"
                  maxLength={18}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="✨"
                  aria-label="Avatar Name"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 text-xs font-bold text-[var(--text-ink)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Save name"
                  title="Save"
                  disabled={!draftName.trim() || draftName.trim() === avatarName.trim()}
                  className="play-chip flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          )}

          {/* Section 1: Studio Level & Collection Progress */}
          <div className="px-4 py-3 space-y-2.5">
            <button
              type="button"
              title={`Lv.${studioLevel} · ${studioLevelTitle}`}
              onClick={() => {
                if (!onOpenMissions) return;
                soundEngine.playClick();
                onOpenMissions();
                onClose();
              }}
              className="w-full text-left space-y-1.5 rounded-xl p-1.5 -mx-1.5 hover:bg-[var(--bg-soft)] transition-colors"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-num font-black text-[var(--text-ink)]">
                  ⭐ {studioLevel}
                </span>
                <span className="font-mono-num text-[11px] font-bold text-[var(--accent-ink)]">
                  {studioLevelProgressPct}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all"
                  style={{ width: `${Math.max(4, studioLevelProgressPct)}%` }}
                />
              </div>
            </button>

            <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-ink)]">📖</span>
                <span className="font-mono-num font-bold text-[var(--accent-ink)]">
                  {discoveredCount}/{totalCatalogCount}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all"
                  style={{ width: `${Math.max(4, collectionPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono-num text-[11px] text-[var(--text-muted)]">
                <span>🖼️ {curatedCollectionsCount}</span>
                <span>✨ {curatedItemsCount}</span>
              </div>
            </div>
          </div>

          {/* Section 2: Color Themes & Grid Density */}
          <div className="px-4 py-3 space-y-2.5">
            <div className="space-y-1.5">
              <div className="grid grid-cols-5 gap-1.5">
                {lightThemes.map((t) => {
                  const selected = appTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      title={t.name}
                      aria-label={t.name}
                      onClick={() => {
                        soundEngine.playClick();
                        setAppTheme(t.id);
                      }}
                      className={`flex h-7 w-full items-center justify-center rounded-lg border transition-transform hover:scale-105 ${
                        selected
                          ? 'ring-2 ring-[var(--accent)] border-transparent'
                          : 'border-[var(--border-hairline)]'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${t.canvasHex} 52%, ${t.accentHex} 52%)`,
                      }}
                    >
                      {selected && <Check className="h-3 w-3 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {darkThemes.map((t) => {
                  const selected = appTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      title={t.name}
                      aria-label={t.name}
                      onClick={() => {
                        soundEngine.playClick();
                        setAppTheme(t.id);
                      }}
                      className={`flex h-7 w-full items-center justify-center rounded-lg border transition-transform hover:scale-105 ${
                        selected
                          ? 'ring-2 ring-[var(--accent)] border-transparent'
                          : 'border-[var(--border-hairline)]'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${t.canvasHex} 55%, ${t.accentHex} 55%)`,
                      }}
                    >
                      {selected && <Check className="h-3 w-3 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Icon-Only View Modes */}
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--bg-soft)] p-0.5">
              {VIEW_MODES.map((vm) => {
                const active = viewMode === vm.id;
                return (
                  <button
                    key={vm.id}
                    type="button"
                    title={vm.label}
                    aria-label={vm.label}
                    onClick={() => {
                      soundEngine.playClick();
                      setViewMode(vm.id);
                    }}
                    className={`flex h-8 items-center justify-center rounded-md transition-colors ${
                      active
                        ? 'bg-[var(--bg-card)] text-[var(--text-ink)] shadow-2xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    {vm.icon}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Compact Icon Toggles Grid */}
          <div className="px-4 py-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              title="Catalog"
              aria-label="Catalog"
              onClick={() => {
                soundEngine.playClick();
                onOpenCollections();
                onClose();
              }}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] py-2.5 hover:border-[var(--accent)]"
            >
              <Table2 className="h-4 w-4 text-[var(--accent)]" />
              <span className="font-mono-num text-[10px] font-bold">{discoveredCount}</span>
            </button>

            {onOpenCabinet && (
              <button
                type="button"
                title="Curate"
                aria-label="Curate"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenCabinet();
                  onClose();
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] py-2.5 hover:border-[var(--accent)]"
              >
                <Archive className="h-4 w-4 text-amber-500" />
                <span className="font-mono-num text-[10px] font-bold">{curatedCollectionsCount}</span>
              </button>
            )}

            <button
              type="button"
              title={soundEnabled ? 'Sound On' : 'Sound Off'}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              onClick={onToggleSound}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 ${
                soundEnabled
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="text-[10px] font-bold">{soundEnabled ? '🔊' : '🔇'}</span>
            </button>

            <button
              type="button"
              title={showItemNames ? 'Hide item names' : 'Show item names'}
              aria-label="Toggle item names"
              onClick={() => {
                soundEngine.playClick();
                onToggleItemNames();
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 ${
                showItemNames
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              <Palette className="h-4 w-4" />
              <span className="text-[10px] font-bold">Aa</span>
            </button>

            <button
              type="button"
              title={showDetailText ? 'Minimal Text' : 'Full Text'}
              aria-label="Toggle detail text"
              onClick={() => {
                soundEngine.playClick();
                toggleDetailText();
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 ${
                showDetailText
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              <BookOpenText className="h-4 w-4" />
              <span className="text-[10px] font-bold">{showDetailText ? '📝' : '✨'}</span>
            </button>

            <button
              type="button"
              title={autoPaintEnabled ? 'Auto-Paint On' : 'Manual Paint'}
              aria-label="Toggle auto-paint"
              onClick={() => {
                soundEngine.playClick();
                toggleAutoPaint();
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 ${
                autoPaintEnabled
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              <Paintbrush className="h-4 w-4" />
              <span className="text-[10px] font-bold">{autoPaintEnabled ? '🖌️' : '✋'}</span>
            </button>
          </div>

          {/* Section 4: Tour, Guide & Reset */}
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            {onReplayTutorial && (
              <button
                type="button"
                title="Replay Tutorial"
                aria-label="Replay Tutorial"
                onClick={() => {
                  soundEngine.playPop();
                  onClose();
                  onReplayTutorial();
                }}
                className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-base hover:border-[var(--accent)]"
              >
                <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              </button>
            )}

            <button
              type="button"
              title="Guide"
              aria-label="Guide"
              onClick={() => {
                soundEngine.playClick();
                onClose();
                onOpenGuide();
              }}
              className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-ink)]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {confirmRestart ? (
              <div className="flex h-10 flex-[2] items-center justify-center gap-1.5 rounded-xl bg-amber-500/15 px-2">
                <button
                  type="button"
                  title="Confirm Reset"
                  aria-label="Confirm Reset"
                  onClick={() => {
                    onClose();
                    onResetGame();
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-600 text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Cancel Reset"
                  aria-label="Cancel Reset"
                  onClick={() => setConfirmRestart(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--bg-card)] text-amber-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                title="Reset Save"
                aria-label="Reset Save"
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmRestart(true);
                }}
                className="flex h-10 flex-1 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
