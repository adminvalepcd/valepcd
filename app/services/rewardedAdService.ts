/**
 * Serviço reutilizável para Anúncios Premiados na Web (Rewarded Web Ads)
 * via Google Publisher Tag (GPT / Google Ad Manager).
 *
 * - Carrega `gpt.js` sob demanda apenas quando necessário (sem impactar o carregamento inicial).
 * - Em ambiente de desenvolvimento (`localhost` / `dev`), utiliza automaticamente o bloco
 *   oficial de demonstração do Google (`/22639388115/rewarded_web_example`) para permitir
 *   testes reais com cronômetro de 5s sem gerar tráfego inválido.
 * - Impõe teto máximo de espera (padrão 5s) para nunca travar o fluxo caso haja AdBlock
 *   ou ausência de inventário disponível.
 */

const GPT_SCRIPT_SRC = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
const GOOGLE_SAMPLE_REWARDED_UNIT = '/22639388115/rewarded_web_example';
const DEFAULT_AD_UNIT_CODE = 'multei_report_rewarded';

const AD_UNIT_PATH_PATTERN = /^\/\d{6,24}\/[A-Za-z0-9_.\-/]{1,120}$/;
const NUMERIC_CODE_PATTERN = /^\d{6,24}$/;

interface GptSlot {
  addService: (service: GptPubAdsService) => void;
}

interface GptRewardedSlotReadyEvent {
  slot: GptSlot;
  makeRewardedVisible: () => void;
}

interface GptRewardedSlotGrantedEvent {
  slot: GptSlot;
  payload?: {
    amount?: number;
    type?: string;
  } | null;
}

interface GptRewardedSlotClosedEvent {
  slot: GptSlot;
}

interface GptSlotRenderEndedEvent {
  slot: GptSlot;
  isEmpty?: boolean;
}

interface GptPubAdsService {
  addEventListener: {
    (type: 'rewardedSlotReady', listener: (event: GptRewardedSlotReadyEvent) => void): void;
    (type: 'rewardedSlotGranted', listener: (event: GptRewardedSlotGrantedEvent) => void): void;
    (type: 'rewardedSlotClosed', listener: (event: GptRewardedSlotClosedEvent) => void): void;
    (type: 'slotRenderEnded', listener: (event: GptSlotRenderEndedEvent) => void): void;
  };
}

interface GoogleTagGlobal {
  cmd: Array<() => void>;
  apiReady?: boolean;
  enums?: {
    OutOfPageFormat?: {
      REWARDED?: unknown;
    };
  };
  pubads: () => GptPubAdsService;
  defineOutOfPageSlot: (adUnitPath: string, format: unknown) => GptSlot | null;
  enableServices: () => void;
  display: (slot: GptSlot) => void;
  destroySlots: (slots?: GptSlot[]) => boolean;
}

declare global {
  interface Window {
    googletag?: GoogleTagGlobal;
  }
}

export interface PreparedRewardedAdResult {
  status: 'ready' | 'unavailable';
  show?: () => Promise<{ granted: boolean; failed?: boolean }>;
  dispose: () => void;
}

interface InternalRewardedSession {
  id: number;
  adUnitPath: string;
  slot: GptSlot | null;
  status: 'loading' | 'ready' | 'showing' | 'disposed' | 'unavailable';
  granted: boolean;
  readyEvent: GptRewardedSlotReadyEvent | null;
  readyWaiters: Array<(res: PreparedRewardedAdResult) => void>;
  closeResolver: ((res: { granted: boolean; failed?: boolean }) => void) | null;
}

let gptLoadPromise: Promise<GoogleTagGlobal | null> | null = null;
let listenersBound = false;
let servicesEnabled = false;
let sessionSequence = 0;
let activeSession: InternalRewardedSession | null = null;

// Diagnóstico em dev (localhost) ou sob demanda em produção via `?addebug=1`
const isRewardedDebugEnabled = (): boolean => {
  if (typeof window === 'undefined') return false;
  if (import.meta.dev) return true;
  try {
    return new URLSearchParams(window.location.search).get('addebug') === '1';
  } catch {
    return false;
  }
};

const debugRewarded = (...args: unknown[]) => {
  if (!isRewardedDebugEnabled()) return;
  try {
    console.info('[rewardedAd]', ...args);
  } catch {
    // ignore
  }
};

/**
 * Enquanto o anúncio premiado está aberto, o GPT altera o histórico (hash `#goog_rewarded`)
 * e usa "voltar" para fechá-lo. Marcamos o <html> para que modais do app ignorem esses
 * eventos de histórico (popstate) e não fechem/cancelem o fluxo por engano.
 */
const REWARDED_OPEN_ATTR = 'data-rewarded-ad-open';
let rewardedOpenReleaseTimer: ReturnType<typeof setTimeout> | null = null;

const markRewardedAdOpen = (open: boolean) => {
  if (typeof document === 'undefined') return;
  if (rewardedOpenReleaseTimer) {
    clearTimeout(rewardedOpenReleaseTimer);
    rewardedOpenReleaseTimer = null;
  }
  if (open) {
    document.documentElement.setAttribute(REWARDED_OPEN_ATTR, 'true');
    return;
  }
  // Mantém a marca por um instante: o popstate do fechamento pode chegar logo depois do evento "closed"
  rewardedOpenReleaseTimer = setTimeout(() => {
    document.documentElement.removeAttribute(REWARDED_OPEN_ATTR);
    rewardedOpenReleaseTimer = null;
  }, 800);
};

export const isRewardedAdOpen = (): boolean => {
  if (typeof document === 'undefined') return false;
  return document.documentElement.hasAttribute(REWARDED_OPEN_ATTR);
};

const isLocalDevHost = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = String(window.location.hostname || '').toLowerCase();
  return Boolean(import.meta.dev || host === 'localhost' || host === '127.0.0.1');
};

const getAdTestQueryMode = (): string => {
  if (typeof window === 'undefined') return '';
  try {
    return String(new URLSearchParams(window.location.search).get('adtest') || '').toLowerCase();
  } catch {
    return '';
  }
};

export const normalizeGamRewardedUnitPath = (rawUnit: string): string => {
  const trimmed = String(rawUnit || '').trim();
  if (!trimmed) return '';
  if (AD_UNIT_PATH_PATTERN.test(trimmed)) {
    return trimmed;
  }
  if (NUMERIC_CODE_PATTERN.test(trimmed)) {
    return `/${trimmed}/${DEFAULT_AD_UNIT_CODE}`;
  }
  return '';
};

const resolveEffectiveAdUnitPath = (configuredUnit: string): string => {
  const queryMode = getAdTestQueryMode();
  if (isLocalDevHost()) {
    if (queryMode === 'empty') return '';
    if (queryMode !== 'prod') return GOOGLE_SAMPLE_REWARDED_UNIT;
  }
  return normalizeGamRewardedUnitPath(configuredUnit);
};

const destroySlotSafely = (slot: GptSlot | null) => {
  if (!slot || typeof window === 'undefined' || !window.googletag?.apiReady) return;
  try {
    window.googletag.cmd.push(() => {
      try {
        window.googletag?.destroySlots([slot]);
      } catch {
        // Ignore slot cleanup errors
      }
    });
  } catch {
    // Ignore
  }
};

const loadGptLibrary = (timeoutMs = 3500): Promise<GoogleTagGlobal | null> => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }

  if (
    document.documentElement.classList.contains('ads-suppressed') ||
    document.body?.classList.contains('ads-suppressed')
  ) {
    debugRewarded('unavailable', { reason: 'ads-suppressed' });
    return Promise.resolve(null);
  }

  window.googletag = window.googletag || ({ cmd: [] } as unknown as GoogleTagGlobal);
  if (window.googletag.apiReady) {
    return Promise.resolve(window.googletag);
  }

  if (gptLoadPromise) {
    return gptLoadPromise;
  }

  gptLoadPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (val: GoogleTagGlobal | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!val) {
        gptLoadPromise = null;
      }
      resolve(val);
    };

    const timer = setTimeout(() => {
      finish(window.googletag?.apiReady ? window.googletag : null);
    }, timeoutMs);

    const markReadyThroughQueue = () => {
      try {
        window.googletag?.cmd.push(() => {
          finish(window.googletag || null);
        });
      } catch {
        finish(null);
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GPT_SCRIPT_SRC}"]`
    );
    if (existingScript) {
      existingScript.addEventListener('error', () => finish(null), { once: true });
      markReadyThroughQueue();
      return;
    }

    const script = document.createElement('script');
    script.src = GPT_SCRIPT_SRC;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.addEventListener(
      'load',
      () => {
        markReadyThroughQueue();
      },
      { once: true }
    );
    script.addEventListener(
      'error',
      () => {
        finish(null);
      },
      { once: true }
    );
    document.head.appendChild(script);
    markReadyThroughQueue();
  });

  return gptLoadPromise;
};

const buildReadyResult = (session: InternalRewardedSession): PreparedRewardedAdResult => ({
  status: 'ready',
  show: () => {
    if (
      activeSession?.id !== session.id ||
      session.status !== 'ready' ||
      !session.readyEvent
    ) {
      return Promise.resolve({ granted: false, failed: true });
    }

    session.status = 'showing';
    session.granted = false;

    return new Promise<{ granted: boolean; failed?: boolean }>((resolve) => {
      session.closeResolver = (outcome) => {
        markRewardedAdOpen(false);
        debugRewarded('resultado', outcome);
        resolve(outcome);
      };
      try {
        markRewardedAdOpen(true);
        debugRewarded('makeRewardedVisible', session.adUnitPath);
        session.readyEvent?.makeRewardedVisible();
      } catch (err) {
        debugRewarded('makeRewardedVisible falhou', err);
        session.closeResolver = null;
        markRewardedAdOpen(false);
        disposeRewardedAdSession();
        resolve({ granted: false, failed: true });
      }
    });
  },
  dispose: () => {
    if (activeSession?.id === session.id) {
      disposeRewardedAdSession();
    }
  }
});

const buildUnavailableResult = (): PreparedRewardedAdResult => ({
  status: 'unavailable',
  dispose: () => {}
});

const settleSessionPreparation = (
  session: InternalRewardedSession,
  result: PreparedRewardedAdResult
) => {
  const waiters = session.readyWaiters.splice(0, session.readyWaiters.length);
  waiters.forEach((fn) => fn(result));
};

const ensurePubAdsListenersBound = (gt: GoogleTagGlobal) => {
  if (listenersBound) return;
  listenersBound = true;

  const pubads = gt.pubads();

  pubads.addEventListener('rewardedSlotReady', (event) => {
    const session = activeSession;
    if (!session || session.slot !== event.slot || session.status !== 'loading') {
      return;
    }
    session.readyEvent = event;
    session.status = 'ready';
    debugRewarded('rewardedSlotReady');
    settleSessionPreparation(session, buildReadyResult(session));
  });

  pubads.addEventListener('rewardedSlotGranted', (event) => {
    const session = activeSession;
    if (!session || session.slot !== event.slot) return;
    session.granted = true;
    debugRewarded('rewardedSlotGranted');
  });

  pubads.addEventListener('rewardedSlotClosed', (event) => {
    const session = activeSession;
    if (!session || session.slot !== event.slot) return;
    const wasGranted = Boolean(session.granted);
    debugRewarded('rewardedSlotClosed', { granted: wasGranted });
    const resolver = session.closeResolver;
    session.closeResolver = null;
    disposeRewardedAdSession();
    if (resolver) {
      resolver({ granted: wasGranted });
    }
  });

  pubads.addEventListener('slotRenderEnded', (event) => {
    const session = activeSession;
    if (!session || session.slot !== event.slot) return;
    debugRewarded('slotRenderEnded', { isEmpty: event.isEmpty });
    if (event.isEmpty && session.status === 'loading') {
      debugRewarded('unavailable', { reason: 'empty-fill', adUnitPath: session.adUnitPath });
      session.status = 'unavailable';
      const slotToDestroy = session.slot;
      session.slot = null;
      if (activeSession?.id === session.id) {
        activeSession = null;
      }
      destroySlotSafely(slotToDestroy);
      settleSessionPreparation(session, buildUnavailableResult());
    }
  });
};

export const disposeRewardedAdSession = (): void => {
  const prev = activeSession;
  if (!prev) return;
  debugRewarded('dispose', { status: prev.status });
  activeSession = null;
  prev.status = 'disposed';
  prev.readyEvent = null;
  const slotToDestroy = prev.slot;
  prev.slot = null;
  destroySlotSafely(slotToDestroy);
  settleSessionPreparation(prev, buildUnavailableResult());
  if (prev.closeResolver) {
    const resolver = prev.closeResolver;
    prev.closeResolver = null;
    resolver({ granted: Boolean(prev.granted) });
  }
};

export const hasRewardedAdConsent = (): boolean => {
  if (typeof document === 'undefined') return false;
  try {
    return /(?:^|;\s*)multei_consent=all(?:;|$)/.test(document.cookie);
  } catch {
    return false;
  }
};

/**
 * Retorna imediatamente o anúncio premiado se ele JÁ estiver pronto em memória.
 * Permite chamar `result.show()` de forma síncrona dentro do clique de opt-in do usuário,
 * preservando a user activation exigida pelo navegador / Google Publisher Tag.
 */
export const getReadyRewardedAd = (configuredUnit: string): PreparedRewardedAdResult | null => {
  if (typeof window === 'undefined' || !hasRewardedAdConsent()) return null;
  const effectiveUnit = resolveEffectiveAdUnitPath(configuredUnit);
  if (!effectiveUnit) return null;
  if (
    activeSession &&
    activeSession.adUnitPath === effectiveUnit &&
    activeSession.status === 'ready' &&
    activeSession.readyEvent
  ) {
    return buildReadyResult(activeSession);
  }
  return null;
};

/**
 * Inicia o pré-carregamento silencioso de um Anúncio Premiado (sem exibi-lo na tela).
 */
export const preloadRewardedAd = (configuredUnit: string): void => {
  if (typeof window === 'undefined') return;
  if (!hasRewardedAdConsent()) {
    debugRewarded('unavailable', { reason: 'no-consent' });
    return;
  }
  const effectiveUnit = resolveEffectiveAdUnitPath(configuredUnit);
  if (!effectiveUnit) {
    debugRewarded('unavailable', { reason: 'invalid-unit', configuredUnit });
    return;
  }

  if (
    activeSession &&
    activeSession.adUnitPath === effectiveUnit &&
    (activeSession.status === 'loading' || activeSession.status === 'ready')
  ) {
    return;
  }

  disposeRewardedAdSession();

  const session: InternalRewardedSession = {
    id: ++sessionSequence,
    adUnitPath: effectiveUnit,
    slot: null,
    status: 'loading',
    granted: false,
    readyEvent: null,
    readyWaiters: [],
    closeResolver: null
  };
  activeSession = session;
  debugRewarded('preload-start', { adUnitPath: effectiveUnit, isLocalDev: isLocalDevHost() });

  void loadGptLibrary(6000).then((gt) => {
    if (!gt || activeSession?.id !== session.id) {
      if (activeSession?.id === session.id) {
        debugRewarded('unavailable', { reason: 'gpt-load-failed', adUnitPath: effectiveUnit });
        session.status = 'unavailable';
        activeSession = null;
        settleSessionPreparation(session, buildUnavailableResult());
      }
      return;
    }

    gt.cmd.push(() => {
      if (activeSession?.id !== session.id) return;
      try {
        const rewardedFormat = gt.enums?.OutOfPageFormat?.REWARDED;
        if (!rewardedFormat) {
          debugRewarded('unavailable', { reason: 'no-rewarded-format', adUnitPath: effectiveUnit });
          session.status = 'unavailable';
          activeSession = null;
          settleSessionPreparation(session, buildUnavailableResult());
          return;
        }

        ensurePubAdsListenersBound(gt);
        const slot = gt.defineOutOfPageSlot(effectiveUnit, rewardedFormat);
        if (!slot) {
          debugRewarded('unavailable', { reason: 'slot-null', adUnitPath: effectiveUnit });
          session.status = 'unavailable';
          activeSession = null;
          settleSessionPreparation(session, buildUnavailableResult());
          return;
        }

        session.slot = slot;
        slot.addService(gt.pubads());
        if (!servicesEnabled) {
          servicesEnabled = true;
          gt.enableServices();
        }
        gt.display(slot);
      } catch (err) {
        debugRewarded('unavailable', {
          reason: 'exception',
          adUnitPath: effectiveUnit,
          message: err instanceof Error ? err.message : String(err)
        });
        session.status = 'unavailable';
        activeSession = null;
        settleSessionPreparation(session, buildUnavailableResult());
      }
    });
  });
};

/**
 * Aguarda até `maxWaitMs` (padrão 8000ms) para que o Anúncio Premiado fique pronto.
 * Se já estiver pré-carregado, retorna imediatamente (0ms).
 * Se não houver anúncio ou atingir o tempo limite, retorna `{ status: 'unavailable' }`.
 */
export const prepareRewardedAdWithTimeout = (
  configuredUnit: string,
  maxWaitMs = 8000
): Promise<PreparedRewardedAdResult> => {
  if (typeof window === 'undefined' || !hasRewardedAdConsent()) {
    return Promise.resolve(buildUnavailableResult());
  }

  const effectiveUnit = resolveEffectiveAdUnitPath(configuredUnit);
  if (!effectiveUnit) {
    return Promise.resolve(buildUnavailableResult());
  }

  const safeWaitMs = Math.min(8000, Math.max(500, Math.round(Number(maxWaitMs) || 8000)));

  if (
    activeSession &&
    activeSession.adUnitPath === effectiveUnit &&
    activeSession.status === 'ready' &&
    activeSession.readyEvent
  ) {
    return Promise.resolve(buildReadyResult(activeSession));
  }

  if (!activeSession || activeSession.adUnitPath !== effectiveUnit || activeSession.status !== 'loading') {
    preloadRewardedAd(configuredUnit);
  }

  const current = activeSession;
  if (!current) {
    return Promise.resolve(buildUnavailableResult());
  }

  if (current.status === 'ready' && current.readyEvent) {
    return Promise.resolve(buildReadyResult(current));
  }

  return new Promise<PreparedRewardedAdResult>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (activeSession?.id === current.id && current.status === 'loading') {
        debugRewarded('unavailable', {
          reason: 'timeout',
          waitMs: safeWaitMs,
          adUnitPath: current.adUnitPath
        });
        disposeRewardedAdSession();
      }
      resolve(buildUnavailableResult());
    }, safeWaitMs);

    current.readyWaiters.push((result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    });
  });
};
