import {
  applyDocumentFontSizeLevel,
  readStoredFontSizeLevel
} from '../composables/useSitePreferences';

/**
 * Garante que tema (`theme` cookie) e tamanho de fonte (`vale_font_size_level`)
 * sejam restaurados em TODAS as rotas, incluindo páginas com `layout: false` (ex.: `/multei`).
 */
export default defineNuxtPlugin(() => {
  if (typeof document === 'undefined') return;
  try {
    const match = document.cookie.match(/(?:^|;\s*)theme=(dark|light)(?:;|$)/);
    if (match?.[1]) {
      document.documentElement.setAttribute('data-theme', match[1]);
    }
  } catch {
    // ignore
  }

  const level = readStoredFontSizeLevel();
  if (level !== 0) {
    applyDocumentFontSizeLevel(level);
  }
});
