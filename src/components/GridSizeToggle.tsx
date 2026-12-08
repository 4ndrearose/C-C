import React, { useCallback, useState } from 'react';
import { soundEngine } from '../game/soundEngine';

export type GridDensity = 'lg' | 'md' | 'sm';

export function useGridDensity(
  storageKey: string,
  defaultDensity: GridDensity = 'md'
): [GridDensity, (next: GridDensity) => void] {
  const [density, setDensityState] = useState<GridDensity>(() => {
    if (typeof window === 'undefined') return defaultDensity;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === 'lg' || saved === 'md' || saved === 'sm') return saved;
    } catch {
      // ignore storage errors
    }
    return defaultDensity;
  });

  const setDensity = useCallback(
    (next: GridDensity) => {
      setDensityState(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // ignore storage errors
      }
    },
    [storageKey]
  );

  return [density, setDensity];
}

interface GridSizeToggleProps {
  value: GridDensity;
  onChange: (next: GridDensity) => void;
  /** Optional tone override for surfaces with custom dark/light theme frames (e.g. Curio Cabinet) */
  tone?: 'theme' | 'light' | 'dark';
  className?: string;
}

const OPTIONS: { id: GridDensity; label: string; title: string }[] = [
  { id: 'lg', label: 'Large grid view', title: 'Large tiles (2 per row)' },
  { id: 'md', label: 'Medium grid view', title: 'Medium tiles (3 per row)' },
  { id: 'sm', label: 'Compact grid view', title: 'Compact tiles (4 per row)' },
];

const GridIcon: React.FC<{ kind: GridDensity }> = ({ kind }) => {
  if (kind === 'lg') {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
        <rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1.2" />
        <rect x="9" y="1.5" width="5.5" height="5.5" rx="1.2" />
        <rect x="1.5" y="9" width="5.5" height="5.5" rx="1.2" />
        <rect x="9" y="9" width="5.5" height="5.5" rx="1.2" />
      </svg>
    );
  }
  if (kind === 'md') {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
        {[1.5, 6.25, 11].map((y) =>
          [1.5, 6.25, 11].map((x) => (
            <rect key={`${x}_${y}`} x={x} y={y} width="3.5" height="3.5" rx="0.8" />
          ))
        )}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
      {[1.25, 4.85, 8.45, 12.05].map((y) =>
        [1.25, 4.85, 8.45, 12.05].map((x) => (
          <rect key={`${x}_${y}`} x={x} y={y} width="2.7" height="2.7" rx="0.6" />
        ))
      )}
    </svg>
  );
};

export const GridSizeToggle: React.FC<GridSizeToggleProps> = ({
  value,
  onChange,
  tone = 'theme',
  className = '',
}) => {
  const wrapperStyle =
    tone === 'dark'
      ? 'border-white/20 bg-black/25'
      : tone === 'light'
        ? 'border-black/15 bg-white/80'
        : 'border-[var(--border-hairline)] bg-[var(--bg-card)]';

  const inactiveStyle =
    tone === 'dark'
      ? 'text-white/70 hover:text-white hover:bg-white/10'
      : tone === 'light'
        ? 'text-[#52434D] hover:text-[#241B22] hover:bg-black/5'
        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-soft)]';

  return (
    <div
      role="group"
      aria-label="Grid tile size"
      className={`inline-flex h-8 shrink-0 items-center gap-0.5 rounded-xl border p-0.5 ${wrapperStyle} ${className}`}
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-label={opt.label}
            aria-pressed={active}
            title={opt.title}
            onClick={() => {
              if (active) return;
              soundEngine.playClick();
              onChange(opt.id);
            }}
            className={`flex h-6.5 w-6.5 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              active
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-2xs'
                : inactiveStyle
            }`}
          >
            <GridIcon kind={opt.id} />
          </button>
        );
      })}
    </div>
  );
};
