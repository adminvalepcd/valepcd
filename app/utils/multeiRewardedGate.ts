/**
 * Controle centralizado da regra de Anúncio Premiado (Rewarded Ad) do Multei.
 *
 * Regra:
 * - 4 análises de foto livres por ciclo; exige cartão de opt-in + anúncio premiado
 *   a partir da 5ª análise concluída pela IA (independentemente de a ocorrência ser
 *   aprovada, rejeitada ou descartada sem salvar) OU após 2 ocorrências salvas.
 * - Reset diário automático à 01:00 da madrugada (horário local do navegador).
 *   Contadores legados sem data gravada também são reiniciados automaticamente.
 * - Fotos reaproveitadas do cache local de 24 h não chamam a IA e não incrementam.
 * - Falhas técnicas da IA (`apiError`) não incrementam o contador.
 * - Quando o anúncio falha tecnicamente (sem inventário, timeout, adblock ou erro
 *   de exibição), a análise atual segue livre (fail-open), o slot é descartado e o
 *   contador de falhas sobe. Após 3 falhas seguidas (tentativa inicial + 2 novas
 *   tentativas), o usuário fica liberado do anúncio até o próximo reset à 01:00.
 * - Fechar o anúncio antes da recompensa (sem erro técnico) NÃO conta como falha.
 * - Ao concluir o anúncio (`outcome.granted === true`), todos os contadores zeram.
 */
import {
  disposeRewardedAdSession,
  hasRewardedAdConsent,
  preloadRewardedAd
} from '../services/rewardedAdService';

export const AI_VALIDATION_COUNT_KEY = 'multei_ai_validation_count';
export const SAVED_OCCURRENCES_COUNT_KEY = 'multei_saved_occurrences_since_ad';
export const AD_FAILED_ATTEMPTS_KEY = 'multei_ad_failed_attempts';
export const AD_CYCLE_DAY_KEY = 'multei_ad_counters_day';

export const AD_RESET_HOUR_LOCAL = 1;
export const AI_VALIDATIONS_PER_AD = 4;
export const SAVED_OCCURRENCES_PER_AD = 2;
export const MAX_AD_FAILURES_BEFORE_BYPASS = 3; // 1 tentativa inicial + 2 retentativas

export type RewardedAdGateReason = 'saved' | 'analyses' | null;

/**
 * Chave YYYY-MM-DD do ciclo diário local com virada à 01:00 da madrugada.
 * Ex.: 00:59 ainda pertence ao dia anterior; 01:00 inicia o novo dia.
 */
export const getAdCycleDayKey = (now: Date = new Date()): string => {
  const shifted = new Date(now.getTime());
  shifted.setHours(shifted.getHours() - AD_RESET_HOUR_LOCAL);
  const year = shifted.getFullYear();
  const month = String(shifted.getMonth() + 1).padStart(2, '0');
  const day = String(shifted.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const readRawInt = (key: string): number => {
  try {
    const n = parseInt(window.localStorage.getItem(key) || '0', 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
};

const ensureCurrentAdCycle = (): void => {
  if (typeof window === 'undefined') return;
  try {
    const currentDay = getAdCycleDayKey();
    const storedDay = window.localStorage.getItem(AD_CYCLE_DAY_KEY);
    if (storedDay !== currentDay) {
      window.localStorage.setItem(AI_VALIDATION_COUNT_KEY, '0');
      window.localStorage.setItem(SAVED_OCCURRENCES_COUNT_KEY, '0');
      window.localStorage.setItem(AD_FAILED_ATTEMPTS_KEY, '0');
      window.localStorage.setItem(AD_CYCLE_DAY_KEY, currentDay);
    }
  } catch {
    // Modo privado ou quota excedida
  }
};

const isGateDebugEnabled = (): boolean => {
  if (typeof window === 'undefined') return false;
  if (import.meta.dev) return true;
  try {
    return new URLSearchParams(window.location.search).get('addebug') === '1';
  } catch {
    return false;
  }
};

const logGate = (event: string, extra?: Record<string, unknown>) => {
  if (!isGateDebugEnabled()) return;
  try {
    console.info('[multeiAdGate]', event, {
      day: getAdCycleDayKey(),
      ai: readAiValidationCount(),
      saved: readSavedOccurrencesCount(),
      failures: readAdFailedAttempts(),
      bypassed: isAdBypassedForCurrentCycle(),
      consent: hasRewardedAdConsent(),
      ...extra
    });
  } catch {
    // ignore
  }
};

export const readAiValidationCount = (): number => {
  if (typeof window === 'undefined') return 0;
  ensureCurrentAdCycle();
  return readRawInt(AI_VALIDATION_COUNT_KEY);
};

export const writeAiValidationCount = (n: number): void => {
  if (typeof window === 'undefined') return;
  ensureCurrentAdCycle();
  try {
    window.localStorage.setItem(AI_VALIDATION_COUNT_KEY, String(Math.max(0, Math.floor(n))));
  } catch {
    // Modo privado ou quota excedida
  }
};

export const readSavedOccurrencesCount = (): number => {
  if (typeof window === 'undefined') return 0;
  ensureCurrentAdCycle();
  return readRawInt(SAVED_OCCURRENCES_COUNT_KEY);
};

export const writeSavedOccurrencesCount = (n: number): void => {
  if (typeof window === 'undefined') return;
  ensureCurrentAdCycle();
  try {
    window.localStorage.setItem(SAVED_OCCURRENCES_COUNT_KEY, String(Math.max(0, Math.floor(n))));
  } catch {
    // Modo privado ou quota excedida
  }
};

export const readAdFailedAttempts = (): number => {
  if (typeof window === 'undefined') return 0;
  ensureCurrentAdCycle();
  return readRawInt(AD_FAILED_ATTEMPTS_KEY);
};

export const writeAdFailedAttempts = (n: number): void => {
  if (typeof window === 'undefined') return;
  ensureCurrentAdCycle();
  try {
    window.localStorage.setItem(AD_FAILED_ATTEMPTS_KEY, String(Math.max(0, Math.floor(n))));
  } catch {
    // Modo privado ou quota excedida
  }
};

export const isAdBypassedForCurrentCycle = (): boolean => {
  return readAdFailedAttempts() >= MAX_AD_FAILURES_BEFORE_BYPASS;
};

export const resetAdCounters = (): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AI_VALIDATION_COUNT_KEY, '0');
    window.localStorage.setItem(SAVED_OCCURRENCES_COUNT_KEY, '0');
    window.localStorage.setItem(AD_FAILED_ATTEMPTS_KEY, '0');
    window.localStorage.setItem(AD_CYCLE_DAY_KEY, getAdCycleDayKey());
  } catch {
    // Modo privado ou quota excedida
  }
  logGate('reset');
};

export const recordRewardedAdFailure = (): { failures: number; bypassed: boolean } => {
  const next = readAdFailedAttempts() + 1;
  writeAdFailedAttempts(next);
  try {
    disposeRewardedAdSession();
  } catch {
    // ignore
  }
  const bypassed = next >= MAX_AD_FAILURES_BEFORE_BYPASS;
  logGate('ad-failed', { failures: next, bypassed });
  return { failures: next, bypassed };
};

export const getAdRequiredReason = (): RewardedAdGateReason => {
  if (isAdBypassedForCurrentCycle()) return null;
  if (readSavedOccurrencesCount() >= SAVED_OCCURRENCES_PER_AD) return 'saved';
  // 1ª (0), 2ª (1), 3ª (2) e 4ª (3) análises livres; na 5ª (ai >= 4) exige anúncio
  if (readAiValidationCount() >= AI_VALIDATIONS_PER_AD) return 'analyses';
  return null;
};

export const isAdRequiredBeforeNextValidation = (): boolean => {
  return getAdRequiredReason() !== null;
};

export const shouldShowRewardedGate = (): boolean => {
  return hasRewardedAdConsent() && isAdRequiredBeforeNextValidation();
};

export const maybePreloadRewardedAd = (adUnit: string): void => {
  if (!adUnit || !shouldShowRewardedGate()) return;
  try {
    preloadRewardedAd(adUnit);
    logGate('preload', { reason: getAdRequiredReason() });
  } catch {
    // Monetização nunca deve quebrar o fluxo principal
  }
};

export const recordCompletedAiValidation = (adUnit?: string): void => {
  const next = readAiValidationCount() + 1;
  writeAiValidationCount(next);
  logGate('ai-completed');
  if (adUnit) {
    maybePreloadRewardedAd(adUnit);
  }
};

export const recordSavedOccurrence = (adUnit?: string): void => {
  const next = readSavedOccurrencesCount() + 1;
  writeSavedOccurrencesCount(next);
  logGate('occurrence-saved');
  if (adUnit) {
    maybePreloadRewardedAd(adUnit);
  }
};

export const resolveValidationAdUnit = (
  publicConfig?: Record<string, unknown> | null
): string => {
  return String(
    publicConfig?.gamRewardedValidationUnit ||
    publicConfig?.gamRewardedReportUnit ||
    '/23391888447/multei_report_rewarded'
  ).trim();
};
