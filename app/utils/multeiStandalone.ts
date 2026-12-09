/**
 * Utilitários para links abertos a partir do Multei instalado (PWA standalone).
 *
 * O manifesto do Multei (`public/manifest-multei.webmanifest`) usa `scope: "/multei"`.
 * Qualquer link que comece com `/multei` (mesmo com `target="_blank"`) é capturado
 * pelo navegador móvel dentro da própria janela standalone do mapa, substituindo o mapa
 * pelas páginas do site Vale PcD com menu completo.
 *
 * Para forçar a abertura no navegador (Chrome Custom Tab no Android, Safari no iOS e aba
 * do navegador no desktop) sem exigir reinstalação do PWA, mapeamos os links informativos
 * para rotas equivalentes fora do escopo `/multei` (`/guia/*`) quando o app está instalado.
 */
const STANDALONE_OUT_OF_SCOPE_MAP: Record<string, string> = {
  '/multei/sobre': '/guia/sobre-multei',
  '/multei/orientacoes': '/guia/orientacoes-multei',
  '/multei/credencial': '/guia/credencial-pcd',
  '/multei/termos': '/guia/termos-multei'
};

export function isMulteiStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const mediaStandalone =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches ||
        window.matchMedia('(display-mode: window-controls-overlay)').matches);
    const iosStandalone = Boolean(
      (window.navigator as Navigator & { standalone?: boolean })?.standalone
    );
    const androidAppReferrer =
      typeof document !== 'undefined' &&
      typeof document.referrer === 'string' &&
      document.referrer.startsWith('android-app://');
    return Boolean(mediaStandalone || iosStandalone || androidAppReferrer);
  } catch {
    return false;
  }
}

export function resolveMulteiExternalHref(inScopeHref: string, isStandalone: boolean): string {
  if (!isStandalone) return inScopeHref;
  const hashIndex = inScopeHref.indexOf('#');
  const basePath = hashIndex >= 0 ? inScopeHref.slice(0, hashIndex) : inScopeHref;
  const hash = hashIndex >= 0 ? inScopeHref.slice(hashIndex) : '';
  const mapped = STANDALONE_OUT_OF_SCOPE_MAP[basePath];
  return mapped ? `${mapped}${hash}` : inScopeHref;
}
