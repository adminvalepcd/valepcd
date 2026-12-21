export type MulteiPwaPlatform = 'android' | 'ios' | 'desktop';
export type MulteiPwaInstallSource = 'appinstalled' | 'standalone_open';

const INSTALL_RECORDED_STORAGE_KEY = 'multei_pwa_install_recorded_v1';

const isLocalDevHost = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = String(window.location.hostname || '').toLowerCase();
  return Boolean(import.meta.dev || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0');
};

let inFlightInstallRecord: Promise<boolean> | null = null;

export function detectMulteiPwaPlatform(): MulteiPwaPlatform {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'desktop';
  const ua = String(navigator.userAgent || '');
  const isIos =
    /iphone|ipod|ipad/i.test(ua) ||
    (navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1);
  if (isIos) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

export function hasRecordedMulteiPwaInstall(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return Boolean(window.localStorage.getItem(INSTALL_RECORDED_STORAGE_KEY));
  } catch {
    return false;
  }
}

function markMulteiPwaInstallRecorded(platform: MulteiPwaPlatform, source: MulteiPwaInstallSource): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      INSTALL_RECORDED_STORAGE_KEY,
      JSON.stringify({ platform, source, recordedAt: Date.now() })
    );
  } catch {
    // Armazenamento indisponível em modo privado restrito
  }
}

/**
 * Registra 1 instalação única por dispositivo no contador anônimo do Firestore (`/api/multei/pwa-install`).
 *
 * - Android/Desktop: dispara no evento `appinstalled` e marca a flag local para não duplicar
 *   quando o app abrir em standalone.
 * - iOS (que não dispara `appinstalled`) e instalações antigas ativas: dispara na 1ª abertura
 *   em modo `standalone` e marca a flag local.
 * - Só grava a flag local após confirmação do servidor; se estiver offline, tenta novamente na próxima abertura.
 */
export async function recordMulteiPwaInstallOnce(source: MulteiPwaInstallSource): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (hasRecordedMulteiPwaInstall()) return false;
  if (inFlightInstallRecord) return inFlightInstallRecord;

  const platform = detectMulteiPwaPlatform();

  inFlightInstallRecord = (async (): Promise<boolean> => {
    try {
      if (isLocalDevHost()) {
        const { isFirebaseMockEnabled, mockRecordMulteiPwaInstall } = await import(
          '~/services/firebaseMockService'
        );
        if (isFirebaseMockEnabled()) {
          mockRecordMulteiPwaInstall(platform);
          markMulteiPwaInstallRecorded(platform, source);
          return true;
        }
      }

      const res = await fetch('/api/multei/pwa-install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, source }),
        keepalive: true
      });
      if (!res.ok) return false;
      markMulteiPwaInstallRecorded(platform, source);
      return true;
    } catch {
      return false;
    } finally {
      inFlightInstallRecord = null;
    }
  })();

  return inFlightInstallRecord;
}
