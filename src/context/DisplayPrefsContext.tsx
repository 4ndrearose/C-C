import React, { createContext, useContext, useEffect, useState } from 'react';

export type AppThemeId =
  | 'porcelain-rose'
  | 'china-blue'
  | 'matcha-cream'
  | 'lavender-mist'
  | 'terracotta-cream'
  | 'zen-dark'
  | 'midnight-jade'
  | 'espresso-velvet';

export type BrowseViewMode = 'grid' | 'gallery' | 'compact';

export interface AppThemeDef {
  id: AppThemeId;
  name: string;
  isDark: boolean;
  canvasHex: string;
  cardHex: string;
  accentHex: string;
  inkHex: string;
}

export const APP_THEMES: AppThemeDef[] = [
  {
    id: 'porcelain-rose',
    name: 'Studio Slate',
    isDark: false,
    canvasHex: '#F6F7F8',
    cardHex: '#FFFFFF',
    accentHex: '#2C6E73',
    inkHex: '#1B2229',
  },
  {
    id: 'china-blue',
    name: 'China Blue',
    isDark: false,
    canvasHex: '#F3F6FA',
    cardHex: '#FFFFFF',
    accentHex: '#2557A7',
    inkHex: '#162033',
  },
  {
    id: 'matcha-cream',
    name: 'Matcha Cream',
    isDark: false,
    canvasHex: '#F5F4EE',
    cardHex: '#FFFEFB',
    accentHex: '#4D7C5D',
    inkHex: '#1E241E',
  },
  {
    id: 'lavender-mist',
    name: 'Lavender Mist',
    isDark: false,
    canvasHex: '#F5F2FA',
    cardHex: '#FFFFFF',
    accentHex: '#7C5CBA',
    inkHex: '#201B2E',
  },
  {
    id: 'terracotta-cream',
    name: 'Terracotta',
    isDark: false,
    canvasHex: '#FAF5EE',
    cardHex: '#FFFDF9',
    accentHex: '#C26243',
    inkHex: '#261C17',
  },
  {
    id: 'zen-dark',
    name: 'Obsidian Slate',
    isDark: true,
    canvasHex: '#111419',
    cardHex: '#1E242E',
    accentHex: '#6EC4B8',
    inkHex: '#F2F5F8',
  },
  {
    id: 'midnight-jade',
    name: 'Midnight Jade',
    isDark: true,
    canvasHex: '#101817',
    cardHex: '#1B2926',
    accentHex: '#6DC0A1',
    inkHex: '#EEF5F2',
  },
  {
    id: 'espresso-velvet',
    name: 'Espresso Velvet',
    isDark: true,
    canvasHex: '#171211',
    cardHex: '#271E1C',
    accentHex: '#D98A54',
    inkHex: '#F6EFEA',
  },
];

const DARK_THEME_IDS = new Set<AppThemeId>(
  APP_THEMES.filter((t) => t.isDark).map((t) => t.id)
);

interface DisplayPrefsContextValue {
  showItemNames: boolean;
  setShowItemNames: (val: boolean) => void;
  toggleShowItemNames: () => void;
  showDetailText: boolean;
  setShowDetailText: (val: boolean) => void;
  toggleDetailText: () => void;
  appTheme: AppThemeId;
  setAppTheme: (theme: AppThemeId) => void;
  isDarkTheme: boolean;
  toggleZenDark: () => void;
  viewMode: BrowseViewMode;
  setViewMode: (mode: BrowseViewMode) => void;
  autoPaintEnabled: boolean;
  setAutoPaintEnabled: (val: boolean) => void;
  toggleAutoPaint: () => void;
  creatorModeEnabled: boolean;
  setCreatorModeEnabled: (val: boolean) => void;
  toggleCreatorMode: () => void;
}

const KEYS = {
  names: 'curio_crate_show_item_names_v2',
  detailText: 'curio_crate_show_detail_text_v1',
  theme: 'curio_crate_app_theme_v1',
  lastLight: 'curio_crate_last_light_theme_v1',
  viewMode: 'curio_crate_browse_view_mode_v1',
  autoPaint: 'curio_crate_auto_paint_v1',
  creatorMode: 'curio_crate_creator_mode_v1',
};

const DisplayPrefsContext = createContext<DisplayPrefsContextValue>({
  showItemNames: false,
  setShowItemNames: () => {},
  toggleShowItemNames: () => {},
  showDetailText: false,
  setShowDetailText: () => {},
  toggleDetailText: () => {},
  appTheme: 'porcelain-rose',
  setAppTheme: () => {},
  isDarkTheme: false,
  toggleZenDark: () => {},
  viewMode: 'grid',
  setViewMode: () => {},
  autoPaintEnabled: true,
  setAutoPaintEnabled: () => {},
  toggleAutoPaint: () => {},
  creatorModeEnabled: false,
  setCreatorModeEnabled: () => {},
  toggleCreatorMode: () => {},
});

export const DisplayPrefsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [showItemNames, setShowItemNames] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(KEYS.names);
      return saved === 'true';
    } catch {
      return false;
    }
  });

  // Visual-Tactile Default: minimal text by default, expandable on demand
  const [showDetailText, setShowDetailText] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(KEYS.detailText) === 'true';
    } catch {
      return false;
    }
  });

  const [appTheme, setAppThemeState] = useState<AppThemeId>(() => {
    try {
      const saved = window.localStorage.getItem(KEYS.theme) as AppThemeId | null;
      if (saved && APP_THEMES.some((t) => t.id === saved)) return saved;
      return 'porcelain-rose';
    } catch {
      return 'porcelain-rose';
    }
  });

  const [lastLightTheme, setLastLightTheme] = useState<AppThemeId>(() => {
    try {
      const saved = window.localStorage.getItem(KEYS.lastLight) as AppThemeId | null;
      if (saved && APP_THEMES.some((t) => t.id === saved && !t.isDark)) return saved;
      return 'porcelain-rose';
    } catch {
      return 'porcelain-rose';
    }
  });

  const [viewMode, setViewMode] = useState<BrowseViewMode>(() => {
    try {
      const saved = window.localStorage.getItem(KEYS.viewMode) as BrowseViewMode | null;
      if (saved === 'grid' || saved === 'gallery' || saved === 'compact') return saved;
      return 'grid';
    } catch {
      return 'grid';
    }
  });

  const [autoPaintEnabled, setAutoPaintEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(KEYS.autoPaint);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  });

  const [creatorModeEnabled, setCreatorModeEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(KEYS.creatorMode) === 'true';
    } catch {
      return false;
    }
  });

  const isDarkTheme = DARK_THEME_IDS.has(appTheme);

  const setAppTheme = (theme: AppThemeId) => {
    setAppThemeState(theme);
    if (!DARK_THEME_IDS.has(theme)) {
      setLastLightTheme(theme);
      try {
        window.localStorage.setItem(KEYS.lastLight, theme);
      } catch {
        // ignore
      }
    }
  };

  const toggleZenDark = () => {
    if (isDarkTheme) {
      setAppThemeState(lastLightTheme || 'porcelain-rose');
    } else {
      setAppThemeState('zen-dark');
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.setAttribute('data-theme', appTheme);
      root.classList.toggle('dark', isDarkTheme);
      const themeObj = APP_THEMES.find((t) => t.id === appTheme);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme && themeObj) {
        metaTheme.setAttribute('content', themeObj.canvasHex);
      }
    }
    try {
      window.localStorage.setItem(KEYS.theme, appTheme);
    } catch {
      // ignore
    }
  }, [appTheme, isDarkTheme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.names, String(showItemNames));
    } catch {
      // ignore
    }
  }, [showItemNames]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.detailText, String(showDetailText));
    } catch {
      // ignore
    }
  }, [showDetailText]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.viewMode, viewMode);
    } catch {
      // ignore
    }
  }, [viewMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.autoPaint, String(autoPaintEnabled));
    } catch {
      // ignore
    }
  }, [autoPaintEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.creatorMode, String(creatorModeEnabled));
    } catch {
      // ignore
    }
  }, [creatorModeEnabled]);

  return (
    <DisplayPrefsContext.Provider
      value={{
        showItemNames,
        setShowItemNames,
        toggleShowItemNames: () => setShowItemNames((prev) => !prev),
        showDetailText,
        setShowDetailText,
        toggleDetailText: () => setShowDetailText((prev) => !prev),
        appTheme,
        setAppTheme,
        isDarkTheme,
        toggleZenDark,
        viewMode,
        setViewMode,
        autoPaintEnabled,
        setAutoPaintEnabled,
        toggleAutoPaint: () => setAutoPaintEnabled((prev) => !prev),
        creatorModeEnabled,
        setCreatorModeEnabled,
        toggleCreatorMode: () => setCreatorModeEnabled((prev) => !prev),
      }}
    >
      {children}
    </DisplayPrefsContext.Provider>
  );
};

export function useDisplayPrefs(): DisplayPrefsContextValue {
  return useContext(DisplayPrefsContext);
}

export function useShowItemNames(): DisplayPrefsContextValue {
  return useContext(DisplayPrefsContext);
}
