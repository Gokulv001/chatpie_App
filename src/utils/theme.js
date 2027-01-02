import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DefaultTheme, DarkTheme } from '@react-navigation/native';
import { colorScheme } from 'react-native-css-interop';

const THEME_STORAGE_KEY = 'chatpie_theme_prefs';

const applyNativeWindScheme = (mode) => {
  const isDark = mode === 'dark';
  try {
    colorScheme?.set?.(isDark ? 'dark' : 'light');
  } catch {}
  try {
    if (typeof document !== 'undefined' && document.documentElement?.classList) {
      document.documentElement.classList.toggle('dark', isDark);
    }
  } catch {}
};

export const ACCENT_THEMES = {
  royal: {
    key: 'royal',
    label: 'Royal',
    primary: '#2563EB',
    secondary: '#0EA5E9',
    deep: '#1D4ED8',
    softLight: '#EFF6FF',
    softDark: 'rgba(37, 99, 235, 0.22)',
  },
  ocean: {
    key: 'ocean',
    label: 'Ocean',
    primary: '#0284C7',
    secondary: '#38BDF8',
    deep: '#0369A1',
    softLight: '#F0F9FF',
    softDark: 'rgba(2, 132, 199, 0.22)',
  },
  indigo: {
    key: 'indigo',
    label: 'Indigo',
    primary: '#4F46E5',
    secondary: '#8B5CF6',
    deep: '#4338CA',
    softLight: '#EEF2FF',
    softDark: 'rgba(79, 70, 229, 0.24)',
  },
  emerald: {
    key: 'emerald',
    label: 'Emerald',
    primary: '#059669',
    secondary: '#14B8A6',
    deep: '#047857',
    softLight: '#ECFDF5',
    softDark: 'rgba(5, 150, 105, 0.22)',
  },
  rose: {
    key: 'rose',
    label: 'Rose',
    primary: '#E11D48',
    secondary: '#FB7185',
    deep: '#BE123C',
    softLight: '#FFF1F2',
    softDark: 'rgba(225, 29, 72, 0.22)',
  },
  amber: {
    key: 'amber',
    label: 'Sunset',
    primary: '#D97706',
    secondary: '#F59E0B',
    deep: '#B45309',
    softLight: '#FFFBEB',
    softDark: 'rgba(217, 119, 6, 0.22)',
  },
};

export const ACCENT_LIST = Object.values(ACCENT_THEMES);

export const LIGHT_PALETTE = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  cardAlt: '#F1F5F9',
  headerBg: '#FFFFFF',
  border: '#E2E8F0',
  borderSoft: '#F1F5F9',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  inputBg: '#F1F5F9',
  tabBarBg: '#FFFFFF',
  iconDefault: '#334155',
  skeletonBase: '#E2E8F0',
  skeletonHighlight: '#F1F5F9',
  overlay: 'rgba(15, 23, 42, 0.45)',
};

export const DARK_PALETTE = {
  bg: '#090E1A',
  card: '#111827',
  cardAlt: '#1E293B',
  headerBg: '#0F172A',
  border: '#1F2937',
  borderSoft: '#1E293B',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#64748B',
  inputBg: '#1E293B',
  tabBarBg: '#0F172A',
  iconDefault: '#E2E8F0',
  skeletonBase: '#1E293B',
  skeletonHighlight: '#334155',
  overlay: 'rgba(2, 6, 23, 0.7)',
};

let currentState = {
  mode: 'light',
  accent: 'royal',
  hydrated: false,
};

const listeners = new Set();

const emit = () => {
  const snapshot = { ...currentState };
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {}
  });
};

const persist = async () => {
  try {
    await AsyncStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ mode: currentState.mode, accent: currentState.accent })
    );
  } catch {}
};

export async function hydrateTheme() {
  if (currentState.hydrated) return currentState;
  try {
    const raw = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const mode = parsed?.mode === 'dark' ? 'dark' : 'light';
      const accent = ACCENT_THEMES[parsed?.accent] ? parsed.accent : 'royal';
      currentState = { mode, accent, hydrated: true };
    } else {
      currentState = { ...currentState, hydrated: true };
    }
  } catch {
    currentState = { ...currentState, hydrated: true };
  }
  applyNativeWindScheme(currentState.mode);
  emit();
  return currentState;
}

export function setThemeMode(mode) {
  const next = mode === 'dark' ? 'dark' : 'light';
  if (currentState.mode === next) return;
  currentState = { ...currentState, mode: next };
  applyNativeWindScheme(next);
  emit();
  persist();
}

export function toggleThemeMode() {
  setThemeMode(currentState.mode === 'dark' ? 'light' : 'dark');
}

export function setAccentTheme(accentKey) {
  if (!ACCENT_THEMES[accentKey]) return;
  if (currentState.accent === accentKey) return;
  currentState = { ...currentState, accent: accentKey };
  emit();
  persist();
}

export function getThemeSnapshot() {
  const isDark = currentState.mode === 'dark';
  const accentInfo = ACCENT_THEMES[currentState.accent] || ACCENT_THEMES.royal;
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  const accentSoft = isDark ? accentInfo.softDark : accentInfo.softLight;

  const baseNav = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseNav,
    dark: isDark,
    colors: {
      ...baseNav.colors,
      primary: accentInfo.primary,
      background: palette.bg,
      card: palette.card,
      text: palette.text,
      border: palette.border,
      notification: accentInfo.primary,
    },
  };

  return {
    mode: currentState.mode,
    isDark,
    accent: currentState.accent,
    accentInfo,
    palette,
    accentSoft,
    colors: {
      ...palette,
      primary: accentInfo.primary,
      secondary: accentInfo.secondary,
      deep: accentInfo.deep,
      soft: accentSoft,
    },
    navTheme,
    setMode: setThemeMode,
    toggleMode: toggleThemeMode,
    setAccent: setAccentTheme,
  };
}

export function useAppTheme() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick((t) => t + 1);
    listeners.add(listener);
    if (!currentState.hydrated) {
      hydrateTheme();
    }
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return getThemeSnapshot();
}
