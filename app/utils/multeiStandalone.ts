/**
 * Detecta quando o Multei está rodando como aplicativo instalado (PWA standalone/fullscreen/minimal-ui).
 */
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
