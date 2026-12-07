/**
 * Controle centralizado da regra de Anúncio Premiado (Rewarded Ad) do Multei.
 *
 * Regra:
 * - Dispara cartão de opt-in + anúncio premiado a cada 2 ocorrências salvas
 *   OU na 4ª análise de foto concluída pela IA (independentemente de a ocorrência
 *   ser aprovada, rejeitada ou descartada sem salvar).
 * - Fotos reaproveitadas do cache local de 24 h não chamam a IA e não incrementam.
 * - Falhas técnicas da IA (`apiError`) não incrementam o contador.
 * - Os contadores só são zerados quando `outcome.granted === true` (o usuário
 *   efetivamente concluiu o anúncio). Se não houver inventário/timeout/adblock,
 *   a análise segue (fail-open) sem apagar o progresso do contador.
 */
import {
  hasRewardedAdConsent,
  preloadRewardedAd
} from '../services/rewardedAdService';

export const AI_VALIDATION_COUNT_KEY = 'multei_ai_validation_count';
export const SAVED_OCCURRENCES_COUNT_KEY = 'multei_saved_occurrences_since_ad';
export const AI_VALIDATIONS_PER_AD = 4;
export const SAVED_OCCURRENCES_PER_AD = 2;

export type RewardedAdGateReason = 'saved' | 'analyses' | null;

const logGate = (event: string, extra?: Record<string, unknown>) => {
  if (typeof window === 'undefined' || !import.meta.dev) return;
  try {
    console.info('[multeiAdGate]', event, {
      ai: readAiValidationCount(),
      saved: readSavedOccurrencesCount(),
      consent: hasRewardedAdConsent(),
      ...extra
    });
  } catch {
    // ignore
  }
};

export const readAiValidationCount = (): number => {
  if (typeof window === 'undefined') return 0;
  try {
    const n = parseInt(window.localStorage.getItem(AI_VALIDATION_COUNT_KEY) || '0', 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
};

export const writeAiValidationCount = (n: number): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AI_VALIDATION_COUNT_KEY, String(Math.max(0, Math.floor(n))));
  } catch {
    // Modo privado ou quota excedida
  }
};

export const readSavedOccurrencesCount = (): number => {
  if (typeof window === 'undefined') return 0;
  try {
    const n = parseInt(window.localStorage.getItem(SAVED_OCCURRENCES_COUNT_KEY) || '0', 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
};

export const writeSavedOccurrencesCount = (n: number): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_OCCURRENCES_COUNT_KEY, String(Math.max(0, Math.floor(n))));
  } catch {
    // Modo privado ou quota excedida
  }
};

export const resetAdCounters = (): void => {
  writeAiValidationCount(0);
  writeSavedOccurrencesCount(0);
  logGate('reset');
};

export const getAdRequiredReason = (): RewardedAdGateReason => {
  if (readSavedOccurrencesCount() >= SAVED_OCCURRENCES_PER_AD) return 'saved';
  // 1ª (0+1=1), 2ª (1+1=2), 3ª (2+1=3) livres; a 4ª análise (3+1=4) exige anúncio
  if (readAiValidationCount() + 1 >= AI_VALIDATIONS_PER_AD) return 'analyses';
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
