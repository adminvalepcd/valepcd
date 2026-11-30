import { defineEventHandler } from 'h3';

type Origem = 'declaracao' | 'confirmacao';

/**
 * POST /api/multei/avisos/notificar-resolucao   (painel: admin ou parceria autenticados)
 * Corpo: { ocorrenciaId, origem: 'declaracao' | 'confirmacao', cardUrl? }
 *
 * Envia "Resolução de ocorrência" para cada inscrito (um e-mail por pessoa) e exclui as inscrições.
 * - Confere no banco que a ocorrência está de fato resolvida.
 * - Idempotente por evento de resolução (marca em `avisos_resolucao_envios`).
 * - Cada inscrição é "reservada" com exclusão condicional antes do envio: duas execuções
 *   concorrentes nunca enviam o mesmo aviso; se o envio falhar, a inscrição é restaurada.
 * - Processa em lotes com orçamento de tempo (Vercel); responde `pendentes: true` para o painel
 *   chamar de novo e continuar de onde parou.
 */
export default defineEventHandler(async (event) => {
  applyNoStoreHeaders(event);
  if (event.method !== 'POST') {
    throw createError({ statusCode: 405, statusMessage: 'Método não permitido.' });
  }
  enforceSameOriginPostRequest(event);
  enforceAdminRateLimit(event, 'avisos-notificar', 30, 60_000);

  const user = await requirePanelUser(event);
  const body = await readJsonBodyLimited<{ ocorrenciaId?: unknown; origem?: unknown; cardUrl?: unknown }>(event);
  const ocorrenciaId = validateOcorrenciaIdOrThrow(body.ocorrenciaId);
  const origem: Origem = body.origem === 'confirmacao' ? 'confirmacao' : 'declaracao';
  const cardUrl = sanitizeCardUrl(event, body.cardUrl);

  return await withInfraGuard(async () => {
    const oc = await loadOcorrencia(event, ocorrenciaId);
    if (!oc || oc.natureza !== 'urbana') {
      throw createError({ statusCode: 404, statusMessage: 'Ocorrência não encontrada.' });
    }
    assertPanelUserCanActOn(user, oc);
    if (!oc.resolvido) {
      throw createError({ statusCode: 409, statusMessage: 'A ocorrência ainda não está resolvida.' });
    }

    const origemTexto =
      user.role === 'admin'
        ? 'declarada pela moderação do Multei após análise'
        : origem === 'confirmacao'
          ? 'declarada pelo órgão responsável após análise'
          : 'declarada pelo órgão responsável';

    const store = getAvisosStore(event);
    const now = Date.now();
    const envioId = `${ocorrenciaId.slice(0, 80)}_${hmacHex(event, `envio|${oc.dataResolucao}`).slice(0, 16)}`;

    const marker = await store.get(COL_ENVIOS, envioId);
    if (marker?.status === 'concluido') {
      return { enviados: 0, pendentes: false, jaEnviado: true };
    }
    if (marker && Number(marker.reserva_ate || 0) > now) {
      return { enviados: 0, pendentes: true, emAndamento: true };
    }
    const leaseUntil = now + 60_000;
    if (!marker) {
      const created = await store.create(COL_ENVIOS, envioId, {
        ocorrenciaId,
        status: 'em_andamento',
        reserva_ate: leaseUntil,
        iniciado_em: new Date(now),
        expira_em: new Date(now + SUBSCRIPTION_TTL_MS)
      });
      if (!created) return { enviados: 0, pendentes: true, emAndamento: true };
    } else {
      await store.update(COL_ENVIOS, envioId, { reserva_ate: leaseUntil });
    }

    const content = buildResolutionEmail({
      local: formatLocal(oc),
      dataResolucao: formatDateBr(oc.dataResolucao),
      origem: origemTexto,
      mapUrl: buildMapLink(oc),
      cardUrl
    });

    const deadline = now + 7000;
    let enviados = 0;
    let falhas = 0;
    let sendFailed = false;
    let remaining = true;

    while (Date.now() < deadline) {
      const batch = await store.queryByOcorrencia(COL_INSCRICOES, ocorrenciaId, 20);
      if (batch.length === 0) {
        remaining = false;
        break;
      }
      for (const row of batch) {
        if (Date.now() >= deadline) break;
        // Reserva atômica: só quem conseguir excluir envia
        const claimed = await store.remove(COL_INSCRICOES, row.id, true);
        if (!claimed) continue;
        let email = '';
        try {
          email = decryptEmail(event, String(row.data.email_cifrado || ''), row.id);
        } catch {
          // Registro corrompido/chave trocada: descartado (já excluído acima)
          falhas += 1;
          continue;
        }
        try {
          await deliverEmail(event, email, content);
          enviados += 1;
        } catch {
          falhas += 1;
          sendFailed = true;
          // Restaura para nova tentativa numa próxima chamada (mantém o prazo original de exclusão)
          const originalExpiry = new Date(String(row.data.expira_em || ''));
          await store.set(COL_INSCRICOES, row.id, {
            ocorrenciaId,
            email_cifrado: String(row.data.email_cifrado || ''),
            cancel_token_hash: String(row.data.cancel_token_hash || ''),
            criado_em: String(row.data.criado_em || new Date(now).toISOString()),
            expira_em: Number.isNaN(originalExpiry.getTime())
              ? new Date(now + SUBSCRIPTION_TTL_MS)
              : originalExpiry
          });
          console.warn('[multei-avisos] Falha ao enviar um aviso de resolução; será tentado novamente.');
          remaining = true;
          break;
        }
      }
      if (sendFailed) break;
    }

    if (!remaining) {
      await store.update(COL_ENVIOS, envioId, { status: 'concluido', reserva_ate: 0, concluido_em: new Date() });
    } else {
      await store.update(COL_ENVIOS, envioId, { reserva_ate: 0 });
    }

    return { enviados, pendentes: remaining, falhas };
  });
});
