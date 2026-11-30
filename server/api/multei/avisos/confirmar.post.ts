import { defineEventHandler } from 'h3';

/**
 * POST /api/multei/avisos/confirmar
 * Corpo: { ocorrenciaId, email, codigo }
 *
 * Confere o código (hash + comparação em tempo constante, até 5 tentativas, validade de 15 min)
 * e transforma o pendente em inscrição confirmada (expira em 12 meses via TTL).
 */
export default defineEventHandler(async (event) => {
  applyNoStoreHeaders(event);
  if (event.method !== 'POST') {
    throw createError({ statusCode: 405, statusMessage: 'Método não permitido.' });
  }
  enforceAdminRateLimit(event, 'avisos-confirmar', 12, 60_000);

  const body = await readJsonBodyLimited<{ ocorrenciaId?: unknown; email?: unknown; codigo?: unknown }>(event);
  const ocorrenciaId = validateOcorrenciaIdOrThrow(body.ocorrenciaId);
  const email = normalizeEmailOrThrow(body.email);
  const code = String(body.codigo ?? '').trim();
  const invalid = () =>
    createError({ statusCode: 400, statusMessage: 'Código inválido ou expirado. Confira ou peça um novo código.' });
  if (!/^\d{6}$/.test(code)) throw invalid();

  return await withInfraGuard(async () => {
    await enforcePersistentLimit(event, 'ip-confirmar', getClientIp(event), 40, 60 * 60 * 1000);

    const store = getAvisosStore(event);
    const subId = subscriptionIdFor(event, ocorrenciaId, email);
    const pending = await store.get(COL_PENDENTES, subId);
    const now = Date.now();
    if (!pending || pending.ocorrenciaId !== ocorrenciaId) throw invalid();

    const attempts = Number(pending.tentativas || 0);
    if (attempts >= CODE_MAX_ATTEMPTS || Number(pending.codigo_expira_em || 0) < now) {
      await store.remove(COL_PENDENTES, subId);
      throw invalid();
    }

    if (!safeEqualHex(String(pending.codigo_hash || ''), codeHashFor(event, subId, code))) {
      await store.update(COL_PENDENTES, subId, { tentativas: attempts + 1 });
      throw invalid();
    }

    await store.set(COL_INSCRICOES, subId, {
      ocorrenciaId,
      email_cifrado: String(pending.email_cifrado || ''),
      cancel_token_hash: String(pending.cancel_token_hash || ''),
      criado_em: new Date(now),
      expira_em: new Date(now + SUBSCRIPTION_TTL_MS)
    });
    await store.remove(COL_PENDENTES, subId);

    return { ok: true };
  });
});
