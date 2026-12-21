import { onMounted, onBeforeUnmount } from 'vue';

export const VALE_FONT_SIZE_STORAGE_KEY = 'vale_font_size_level';
export type SiteTheme = 'light' | 'dark';

const clampFontLevel = (raw: number): number => {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(-3, Math.min(3, Math.round(raw)));
};

/**
 * Aplica escala percentual relativa em <html> para preservar o tamanho de fonte
 * configurado no sistema operacional / navegador do aparelho (100% no padrão).
 */
export const applyDocumentFontSizeLevel = (level: number): void => {
  if (typeof document === 'undefined') return;
  const safe = clampFontLevel(level);
  const multiplier = 1 + safe * 0.1;
  document.documentElement.style.fontSize = safe === 0 ? '' : `${Math.round(multiplier * 100)}%`;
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
  const themeCookie = useCookie<SiteTheme | null>('theme', {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    default: () => null
  });

  // Mantém o HTML SSR determinístico ('light') para compatibilidade com cache ISR na borda.
  // O script inline no <head> já aplica `data-theme` antes da primeira pintura (sem flash/CLS),
  // e o `onMounted` sincroniza o estado reativo após a hidratação.
  const currentTheme = useState<SiteTheme>('theme', () => 'light');
  const fontSizeLevel = useState<number>('vale_font_size_level', () => 0);

  const applyThemeDom = (next: SiteTheme) => {
    currentTheme.value = next;
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next);
    }
  };

  const setTheme = (next: SiteTheme) => {
    const normalized: SiteTheme = next === 'dark' ? 'dark' : 'light';
    themeCookie.value = normalized;
    applyThemeDom(normalized);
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

  let colorSchemeMedia: MediaQueryList | null = null;
  let onSystemSchemeChange: ((event: MediaQueryListEvent) => void) | null = null;

  onMounted(() => {
    const stored = readStoredFontSizeLevel();
    fontSizeLevel.value = stored;
    if (stored !== 0) {
      applyDocumentFontSizeLevel(stored);
    }

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      colorSchemeMedia = window.matchMedia('(prefers-color-scheme: dark)');
      if (!themeCookie.value) {
        applyThemeDom(colorSchemeMedia.matches ? 'dark' : 'light');
      } else {
        applyThemeDom(themeCookie.value === 'dark' ? 'dark' : 'light');
      }

      onSystemSchemeChange = (event: MediaQueryListEvent) => {
        if (!themeCookie.value) {
          applyThemeDom(event.matches ? 'dark' : 'light');
        }
      };
      colorSchemeMedia.addEventListener?.('change', onSystemSchemeChange);
    } else if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', currentTheme.value);
    }
  });

  onBeforeUnmount(() => {
    if (colorSchemeMedia && onSystemSchemeChange) {
      colorSchemeMedia.removeEventListener?.('change', onSystemSchemeChange);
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
