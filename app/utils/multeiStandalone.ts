/**
 * Utilitários de modo instalado (PWA standalone) e escopo `/multei/app`.
 *
 * O manifesto do Multei (`public/manifest-multei.webmanifest`) usa `start_url` e `scope`
 * em `/multei/app`. Assim:
 * - Navegar na web pelo celular em `/multei`, `/multei/sobre`, `/multei/painel` etc.
 *   permanece no navegador sem que o Android WebAPK capture o link.
 * - Tocar no ícone instalado abre `/multei/app`, e toda navegação interna das páginas
 *   informativas permanece em `/multei/app/*` via SPA (sem splash de recarregamento e
 *   com o botão Voltar retornando para a tela anterior / mapa).
 */
const MULTEI_APP_ROUTE_MAP: Record<string, string> = {
  '/multei': '/multei/app',
  '/multei/sobre': '/multei/app/sobre',
  '/multei/orientacoes': '/multei/app/orientacoes',
  '/multei/o-que-registrar': '/multei/app/o-que-registrar',
  '/multei/credencial': '/multei/app/credencial',
  '/multei/termos': '/multei/app/termos'
};

export function isMulteiRoute(path: string | null | undefined): boolean {
  const clean = String(path || '').trim().toLowerCase();
  return /^\/(?:(?:en|es)\/)?multei(?:\/|$)/.test(clean);
}

export function isMulteiAppRoute(path: string | null | undefined): boolean {
  const clean = String(path || '').trim().toLowerCase();
  return /^\/(?:(?:en|es)\/)?multei\/app(?:\/|$)/.test(clean);
}

export function isMulteiStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    // Não incluir `(display-mode: fullscreen)`: no desktop (F11 / tela cheia do macOS)
    // navegadores comuns ativam fullscreen mesmo fora de um PWA instalado.
    const mediaStandalone =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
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

export function resolveMulteiRoutePath(targetPath: string, currentPath?: string): string {
  if (!isMulteiAppRoute(currentPath)) return targetPath;
  const hashIndex = targetPath.indexOf('#');
  const basePath = hashIndex >= 0 ? targetPath.slice(0, hashIndex) : targetPath;
  const hash = hashIndex >= 0 ? targetPath.slice(hashIndex) : '';
  const mapped = MULTEI_APP_ROUTE_MAP[basePath];
  return mapped ? `${mapped}${hash}` : targetPath;
}
