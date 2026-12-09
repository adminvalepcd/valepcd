import { createHash } from 'node:crypto';
import { createError, defineEventHandler, getRequestHeader, getRequestIP, readBody, setResponseHeader } from 'h3';
import { isMulteiMockRequest } from '../../utils/multeiAvisos';
import { firestoreIncrementPwaInstall, GoogleServiceUnavailableError } from '../../utils/multeiGoogle';

/**
 * Contador anônimo de instalações únicas do PWA Multei em `estatisticas/resumo`.
 *
 * - Não grava IP, User-Agent, cookies nem qualquer dado pessoal no Firestore (LGPD).
 * - Usa a conta de serviço server-side (`MULTEI_GOOGLE_SA_JSON_B64`) com incremento atômico.
 * - Protegido por validação estrita de allow-list, checagem de mesma origem em produção e
 *   rate limit leve em memória por hash do IP.
 */
const ALLOWED_PLATFORMS = new Set(['android', 'ios', 'desktop'] as const);
const ALLOWED_SOURCES = new Set(['appinstalled', 'standalone_open'] as const);

type AllowedPlatform = 'android' | 'ios' | 'desktop';
type AllowedSource = 'appinstalled' | 'standalone_open';

const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hora
const RATE_MAX_REQUESTS = 6;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkIpRateLimit(rawIp: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const key = createHash('sha256').update(`pwa-install|${rawIp || 'unknown'}`).digest('hex').slice(0, 24);
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

function isAllowedOrigin(event: Parameters<typeof getRequestHeader>[0]): boolean {
  if (process.env.NODE_ENV !== 'production') return true;
  const host = String(getRequestHeader(event, 'host') || '').trim().toLowerCase();
  const origin = String(getRequestHeader(event, 'origin') || '').trim().toLowerCase();
  const referer = String(getRequestHeader(event, 'referer') || '').trim().toLowerCase();
  const candidate = origin || referer;
  if (!candidate) return false;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase();
    return (
      h === 'www.valepcd.com.br' ||
      h === 'valepcd.com.br' ||
      (Boolean(host) && parsed.host.toLowerCase() === host)
    );
  } catch {
    return false;
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store');

  if (!isAllowedOrigin(event)) {
    throw createError({ statusCode: 403, statusMessage: 'Origem não autorizada.' });
  }

  let body: Record<string, unknown> = {};
  try {
    const raw = await readBody(event);
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      body = raw as Record<string, unknown>;
    }
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Corpo da requisição inválido.' });
  }

  const platform = String(body.platform || '').trim().toLowerCase() as AllowedPlatform;
  const source = String(body.source || '').trim().toLowerCase() as AllowedSource;

  if (!ALLOWED_PLATFORMS.has(platform) || !ALLOWED_SOURCES.has(source)) {
    throw createError({ statusCode: 400, statusMessage: 'Parâmetros de plataforma ou origem inválidos.' });
  }

  if (isMulteiMockRequest(event)) {
    return { ok: true, mocked: true, platform, source };
  }

  const clientIp = getRequestIP(event, { xForwardedFor: true }) || '';
  if (!checkIpRateLimit(clientIp)) {
    throw createError({ statusCode: 429, statusMessage: 'Limite temporário atingido.' });
  }

  try {
    const { total, platformTotal } = await firestoreIncrementPwaInstall(platform);
    return { ok: true, total, platformTotal };
  } catch (err) {
    if (err instanceof GoogleServiceUnavailableError) {
      throw createError({ statusCode: 503, statusMessage: 'Serviço de estatísticas temporariamente indisponível.' });
    }
    console.warn('[pwa-install] Falha ao incrementar contador anônimo de instalações.');
    throw createError({ statusCode: 503, statusMessage: 'Não foi possível registrar a métrica agora.' });
  }
});
