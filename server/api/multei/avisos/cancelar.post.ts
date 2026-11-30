import { defineEventHandler } from 'h3';

/**
 * POST /api/multei/avisos/cancelar
 * Corpo: { token: "<idInscricao>.<tokenAleatorio>" }
 *
 * Chamado pela página /multei/cancelar-aviso somente após o clique em "Confirmar cancelamento"
 * (o link do e-mail não cancela sozinho, por causa de leitores que abrem links automaticamente).
 */
export default defineEventHandler(async (event) => {
  applyNoStoreHeaders(event);
  if (event.method !== 'POST') {
    throw createError({ statusCode: 405, statusMessage: 'Método não permitido.' });
  }
  enforceAdminRateLimit(event, 'avisos-cancelar', 10, 60_000);

  const body = await readJsonBodyLimited<{ token?: unknown }>(event, 1024);
  const raw = String(body.token ?? '').trim();
  const match = raw.match(/^([a-f0-9]{40})\.([A-Za-z0-9_-]{20,64})$/);
  if (!match) {
    throw createError({ statusCode: 400, statusMessage: 'Link de cancelamento inválido.' });
  }
  const [, subId, token] = match;

  return await withInfraGuard(async () => {
    await enforcePersistentLimit(event, 'ip-cancelar', getClientIp(event), 30, 60 * 60 * 1000);
    const store = getAvisosStore(event);
    const sub = await store.get(COL_INSCRICOES, subId);
    if (!sub || !safeEqualHex(String(sub.cancel_token_hash || ''), cancelHashFor(event, subId, token))) {
      // Já enviado, já cancelado, expirado ou token incorreto: mesma resposta neutra
      return { status: 'inexistente' as const };
    }
    await store.remove(COL_INSCRICOES, subId);
    return { status: 'cancelado' as const };
  });
});
