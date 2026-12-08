import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeAvatarOutfitStats,
  getAllEquippedIdSet,
} from '../game/itemEngine';
import { getStudioBackdrop } from '../game/studioBackdrops';
import {
  AvatarLook,
  EquippedSlots,
  ItemCategory,
  OutfitPreset,
  OwnedItem,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { HighrisePaperDoll } from './HighrisePaperDoll';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

export const SAVED_LOOK_SLOT_COUNT = 6;

interface SavedLooksModalProps {
  outfitPresets: (OutfitPreset | null)[];
  inventory: OwnedItem[];
  equipped: EquippedSlots;
  avatarLook: AvatarLook;
  equippedWigId: string;
  layerOrder?: ItemCategory[];
  activeCodexAuraId?: string | null;
  catalogVersion?: number;
  hasEquippedClothes: boolean;
  onClose: () => void;
  onSavePreset: (slotIdx: number, name: string) => void;
  onLoadPreset: (slotIdx: number) => void;
  onRenamePreset?: (slotIdx: number, name: string) => void;
  onDeletePreset?: (slotIdx: number) => void;
  onClearAllClothes?: () => void;
}

function formatSavedDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Saved';
  }
}

export const SavedLooksModal: React.FC<SavedLooksModalProps> = ({
  outfitPresets,
  inventory,
  equipped,
  activeCodexAuraId = null,
  catalogVersion = 0,
  hasEquippedClothes,
  onClose,
  onSavePreset,
  onLoadPreset,
  onRenamePreset,
  onDeletePreset,
  onClearAllClothes,
}) => {
  const { showDetailText } = useDisplayPrefs();
  const [quickName, setQuickName] = useState('');
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<number | null>(null);
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const slots = useMemo(
    () =>
      Array.from({ length: SAVED_LOOK_SLOT_COUNT }, (_, idx) => outfitPresets[idx] ?? null),
    [outfitPresets]
  );

  const savedCount = useMemo(() => slots.filter(Boolean).length, [slots]);
  const firstEmptyIdx = useMemo(() => slots.findIndex((s) => !s), [slots]);
  const currentEquippedCount = useMemo(() => getAllEquippedIdSet(equipped).size, [equipped]);

  const showToast = (msg: string) => {
    setFeedback(msg);
  };

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 1800);
    return () => window.clearTimeout(t);
  }, [feedback]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingSlot !== null) {
          setEditingSlot(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [editingSlot, onClose]);

  const handleQuickSave = (e: React.FormEvent) => {
    e.preventDefault();
    const targetIdx = firstEmptyIdx !== -1 ? firstEmptyIdx : 0;
    const label = quickName.trim() || `Look #${targetIdx + 1}`;
    soundEngine.playPop();
    onSavePreset(targetIdx, label);
    setQuickName('');
    showToast(`Saved "${label}" to Slot ${targetIdx + 1}`);
  };

  const commitRename = (slotIdx: number) => {
    const trimmed = editDraft.trim();
    if (trimmed) {
      soundEngine.playClick();
      if (onRenamePreset) {
        onRenamePreset(slotIdx, trimmed);
      } else {
        onSavePreset(slotIdx, trimmed);
      }
      showToast(`Renamed to "${trimmed}"`);
    }
    setEditingSlot(null);
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const modalContent = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 px-3 py-4 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Saved Looks Lookbook"
        className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="flex h-8 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-bold text-[var(--text-ink)] hover:border-[var(--accent-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Bookmark className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <h2 className="font-display text-base sm:text-lg font-black text-[var(--text-ink)] truncate">
                  Saved Looks
                </h2>
                <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
                  {savedCount}/{SAVED_LOOK_SLOT_COUNT}
                </span>
              </div>
              {showDetailText && (
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Save, preview, rename, and swap complete outfits with hair &amp; backdrop.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close Saved Looks"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--text-muted)] transition-colors hover:text-[var(--text-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Save Bar */}
        <form
          onSubmit={handleQuickSave}
          className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 sm:px-5"
        >
          <input
            type="text"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            maxLength={28}
            placeholder={
              firstEmptyIdx !== -1
                ? `Name look (${currentEquippedCount} worn)...`
                : 'Name to replace Slot 1...'
            }
            className="min-h-[38px] flex-1 min-w-[160px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-ink)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="submit"
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 text-xs font-extrabold text-[var(--accent-contrast)] transition-opacity hover:opacity-95 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {firstEmptyIdx !== -1 ? `Save #${firstEmptyIdx + 1}` : 'Save #1'}
            </span>
          </button>
        </form>

        {/* Inline Feedback Toast */}
        {feedback && (
          <div className="bg-[var(--accent-soft)] px-4 py-1.5 text-center text-xs font-bold text-[var(--accent-ink)] border-b border-[var(--border-hairline)]">
            {feedback}
          </div>
        )}

        {/* 6 Visual Lookbook Cards Grid */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {slots.map((preset, slotIdx) => {
              if (!preset) {
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    onClick={() => {
                      const label = quickName.trim() || `Look #${slotIdx + 1}`;
                      soundEngine.playPop();
                      onSavePreset(slotIdx, label);
                      setQuickName('');
                      showToast(`Saved "${label}" to Slot ${slotIdx + 1}`);
                    }}
                    className="group flex min-h-[214px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-center transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-card)] text-[var(--accent-ink)] shadow-xs transition-transform group-hover:scale-105">
                      <Plus className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-display text-xs font-extrabold text-[var(--text-ink)]">
                        Slot {slotIdx + 1}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                        Save current outfit
                      </p>
                    </div>
                  </button>
                );
              }

              const presetBackdrop = getStudioBackdrop(preset.roomTheme);
              const presetPieceCount = getAllEquippedIdSet(preset.equipped).size;
              const presetStats = computeAvatarOutfitStats(preset.equipped, inventory);
              const isEditing = editingSlot === slotIdx;
              const isConfirmDelete = confirmDeleteSlot === slotIdx;
              const isConfirmOverwrite = confirmOverwriteSlot === slotIdx;

              return (
                <div
                  key={preset.id || slotIdx}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-xs transition-colors hover:border-[var(--border-strong)]"
                >
                  {/* Live Mini Paper Doll Preview on Saved Studio Backdrop */}
                  <div
                    data-true-color="true"
                    className="item-true-color relative flex h-[132px] w-full items-center justify-center overflow-hidden bg-[var(--bg-soft)]"
                    style={
                      presetBackdrop.cssBackground
                        ? { background: presetBackdrop.cssBackground }
                        : undefined
                    }
                  >
                    {presetBackdrop.imageSrc && (
                      <img
                        src={presetBackdrop.imageSrc}
                        alt={presetBackdrop.label}
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
                        style={{ filter: presetBackdrop.imageFilter ?? 'none' }}
                      />
                    )}
                    <div className="pointer-events-none relative z-10 h-full w-full">
                      <HighrisePaperDoll
                        look={preset.avatarLook}
                        equipped={preset.equipped}
                        inventory={inventory}
                        equippedWigId={preset.equippedWigId}
                        angle="threeQuarter"
                        layerOrder={preset.layerOrder}
                        activeCodexAuraId={activeCodexAuraId}
                        catalogVersion={catalogVersion}
                      />
                    </div>

                    {/* Subtle Top-Left Slot Number */}
                    <span className="absolute left-2 top-2 z-20 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 px-1.5 py-0.5 font-mono-num text-[10px] font-black text-[var(--text-ink)] backdrop-blur-xs">
                      #{slotIdx + 1}
                    </span>

                    {/* Top-Right Rename & Delete Icon Affordances */}
                    <div className="absolute right-1.5 top-1.5 z-20 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setConfirmDeleteSlot(null);
                          setConfirmOverwriteSlot(null);
                          setEditingSlot(slotIdx);
                          setEditDraft(preset.name);
                        }}
                        aria-label={`Rename ${preset.name}`}
                        title="Rename look"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 text-[var(--text-muted)] shadow-xs hover:text-[var(--text-ink)]"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      {onDeletePreset && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setEditingSlot(null);
                            setConfirmOverwriteSlot(null);
                            setConfirmDeleteSlot((prev) => (prev === slotIdx ? null : slotIdx));
                          }}
                          aria-label={`Delete ${preset.name}`}
                          title="Delete saved look"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 text-[var(--text-muted)] shadow-xs hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Card Details & Actions */}
                  <div className="flex flex-1 flex-col justify-between p-2.5">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          commitRename(slotIdx);
                        }}
                        className="flex items-center gap-1"
                      >
                        <input
                          type="text"
                          autoFocus
                          maxLength={28}
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="h-7 min-w-0 flex-1 rounded-lg border border-[var(--accent)] bg-[var(--bg-canvas)] px-2 text-xs font-bold text-[var(--text-ink)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save name"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div>
                        <p className="truncate font-display text-xs font-extrabold text-[var(--text-ink)]">
                          {preset.name}
                        </p>
                        <p className="mt-0.5 text-[10px] font-medium text-[var(--text-muted)] font-mono-num">
                          {presetPieceCount} pcs · {presetStats.stylePower} Style ·{' '}
                          {formatSavedDate(preset.savedAt)}
                        </p>
                      </div>
                    )}

                    {/* Confirm Delete / Confirm Overwrite / Standard Wear + Update */}
                    <div className="mt-2.5">
                      {isConfirmDelete && onDeletePreset ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onDeletePreset(slotIdx);
                              setConfirmDeleteSlot(null);
                              showToast(`Removed Slot ${slotIdx + 1}`);
                            }}
                            className="min-h-[34px] flex-1 rounded-lg bg-rose-600 text-[11px] font-bold text-white hover:bg-rose-700"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlot(null)}
                            className="min-h-[34px] rounded-lg bg-[var(--bg-soft)] px-2.5 text-[11px] font-bold text-[var(--text-ink)]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : isConfirmOverwrite ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPop();
                              onSavePreset(slotIdx, preset.name);
                              setConfirmOverwriteSlot(null);
                              showToast(`Updated "${preset.name}"`);
                            }}
                            className="min-h-[34px] flex-1 rounded-lg bg-[var(--ink-btn-bg)] text-[11px] font-bold text-[var(--ink-btn-text)]"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmOverwriteSlot(null)}
                            className="min-h-[34px] rounded-lg bg-[var(--bg-soft)] px-2.5 text-[11px] font-bold text-[var(--text-ink)]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPop();
                              onLoadPreset(slotIdx);
                              showToast(`Wearing "${preset.name}"`);
                            }}
                            className="min-h-[36px] flex-1 rounded-xl bg-[var(--accent)] px-2.5 text-xs font-extrabold text-[var(--accent-contrast)] transition-opacity hover:opacity-90 whitespace-nowrap"
                          >
                            Wear
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setConfirmDeleteSlot(null);
                              setConfirmOverwriteSlot(slotIdx);
                            }}
                            title="Update slot with current outfit"
                            aria-label={`Update ${preset.name} with current outfit`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Utilities: Starter Outfit Reset */}
        {onClearAllClothes && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 sm:px-5">
            <button
              type="button"
              disabled={!hasEquippedClothes}
              onClick={() => {
                soundEngine.playClick();
                onClearAllClothes();
                showToast('Reset to starter outfit');
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-bold text-[var(--text-ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)] disabled:opacity-45 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{hasEquippedClothes ? 'Reset Outfit' : 'Starter Outfit'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
