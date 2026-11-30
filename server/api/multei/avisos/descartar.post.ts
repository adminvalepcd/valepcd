import { defineEventHandler } from 'h3';

/**
 * POST /api/multei/avisos/descartar   (painel: somente admin)
 * Corpo: { ocorrenciaId }
 *
 * Quando a moderação remove a ocorrência do mapa (denúncia procedente ou duplicidade), as
 * inscrições são excluídas sem envio (LGPD: o dado não tem mais finalidade).
 */
export default defineEventHandler(async (event) => {
  applyNoStoreHeaders(event);
  if (event.method !== 'POST') {
    throw createError({ statusCode: 405, statusMessage: 'Método não permitido.' });
  }
  enforceSameOriginPostRequest(event);
  enforceAdminRateLimit(event, 'avisos-descartar', 30, 60_000);

  const user = await requirePanelUser(event);
  if (user.role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Acesso restrito à moderação.' });
  }
  const body = await readJsonBodyLimited<{ ocorrenciaId?: unknown }>(event, 1024);
  const ocorrenciaId = validateOcorrenciaIdOrThrow(body.ocorrenciaId);

  return await withInfraGuard(async () => {
    const oc = await loadOcorrencia(event, ocorrenciaId);
    // Só descarta se a ocorrência realmente saiu do mapa (evita apagar inscrições por engano)
    if (oc && oc.ativo && !isMulteiMockRequest(event)) {
      return { removidos: 0 };
    }
    const store = getAvisosStore(event);
    let removidos = 0;
    for (let round = 0; round < 10; round++) {
      const batch = await store.queryByOcorrencia(COL_INSCRICOES, ocorrenciaId, 50);
      if (batch.length === 0) break;
      for (const row of batch) {
        if (await store.remove(COL_INSCRICOES, row.id)) removidos += 1;
      }
    }
    return { removidos };
  });
});
