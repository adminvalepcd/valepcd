import { onMounted } from 'vue';

export const VALE_FONT_SIZE_STORAGE_KEY = 'vale_font_size_level';
export type SiteTheme = 'light' | 'dark';

const clampFontLevel = (raw: number): number => {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(-3, Math.min(3, Math.round(raw)));
};

export const applyDocumentFontSizeLevel = (level: number): void => {
  if (typeof document === 'undefined') return;
  const safe = clampFontLevel(level);
  const multiplier = 1 + safe * 0.1;
  document.documentElement.style.fontSize = `${multiplier * 16}px`;
  document.documentElement.dataset.fontLevel = String(safe);
};

export const readStoredFontSizeLevel = (): number => {
  if (typeof window === 'undefined') return 0;
  try {
    const parsed = parseInt(window.localStorage.getItem(VALE_FONT_SIZE_STORAGE_KEY) || '0', 10);
    return clampFontLevel(parsed);
  } catch {
    return 0;
  }
};

export function useSitePreferences() {
  const themeCookie = useCookie<SiteTheme>('theme', {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    default: () => 'light'
  });

  const currentTheme = useState<SiteTheme>('theme', () =>
    themeCookie.value === 'dark' ? 'dark' : 'light'
  );
  const fontSizeLevel = useState<number>('vale_font_size_level', () => 0);

  useHead({
    htmlAttrs: {
      'data-theme': currentTheme
    }
  });

  const setTheme = (next: SiteTheme) => {
    const normalized: SiteTheme = next === 'dark' ? 'dark' : 'light';
    themeCookie.value = normalized;
    currentTheme.value = normalized;
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', normalized);
    }
  };

  const toggleTheme = () => {
    setTheme(currentTheme.value === 'dark' ? 'light' : 'dark');
  };

  const changeFontSize = (direction: 1 | -1) => {
    const next = clampFontLevel(fontSizeLevel.value + direction);
    fontSizeLevel.value = next;
    applyDocumentFontSizeLevel(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VALE_FONT_SIZE_STORAGE_KEY, String(next));
      } catch {
        // Armazenamento indisponível em modo privado
      }
    }
  };

  const resetFontSize = () => {
    fontSizeLevel.value = 0;
    applyDocumentFontSizeLevel(0);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(VALE_FONT_SIZE_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  };

  onMounted(() => {
    const stored = readStoredFontSizeLevel();
    fontSizeLevel.value = stored;
    if (stored !== 0) {
      applyDocumentFontSizeLevel(stored);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', currentTheme.value);
    }
  });

  return {
    currentTheme,
    fontSizeLevel,
    setTheme,
    toggleTheme,
    changeFontSize,
    resetFontSize
  };
}
