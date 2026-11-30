import { defineEventHandler } from 'h3';

/**
 * POST /api/multei/avisos/solicitar-codigo
 * Corpo: { ocorrenciaId, email, consentimento: true, turnstileToken }
 *
 * Gera um código de 6 dígitos (válido por 15 min) e o envia ao e-mail informado, com o link
 * "Cancelar aviso". Nada é confirmado aqui: sem o código, o pendente some em 24 h (TTL).
 */
export default defineEventHandler(async (event) => {
  applyNoStoreHeaders(event);
  if (event.method !== 'POST') {
    throw createError({ statusCode: 405, statusMessage: 'Método não permitido.' });
  }
  // 1ª barreira barata em memória (por instância), antes de qualquer chamada externa
  enforceAdminRateLimit(event, 'avisos-solicitar', 6, 60_000);

  const body = await readJsonBodyLimited<{
    ocorrenciaId?: unknown;
    email?: unknown;
    consentimento?: unknown;
    turnstileToken?: unknown;
  }>(event);

  const ocorrenciaId = validateOcorrenciaIdOrThrow(body.ocorrenciaId);
  const email = normalizeEmailOrThrow(body.email);
  if (body.consentimento !== true) {
    throw createError({ statusCode: 400, statusMessage: 'É preciso aceitar o uso do e-mail para este aviso.' });
  }

  await verifyTurnstileOrThrow(event, body.turnstileToken);

  return await withInfraGuard(async () => {
    const ip = getClientIp(event);
    await enforcePersistentLimit(event, 'ip-codigo', ip, 10, 24 * 60 * 60 * 1000);
    await enforcePersistentLimit(event, 'email-codigo', email, 3, 60 * 60 * 1000);

    const oc = await loadOcorrencia(event, ocorrenciaId);
    // Só ocorrências de Mobilidade urbana, visíveis no mapa e ainda não resolvidas
    if (!oc || oc.natureza !== 'urbana' || !oc.ativo || (oc.resolvido && !isMulteiMockRequest(event))) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Não é possível acompanhar esta ocorrência no momento.'
      });
    }

    const store = getAvisosStore(event);
    const subId = subscriptionIdFor(event, ocorrenciaId, email);
    const code = generateCode();
    const cancelToken = generateCancelToken();
    const now = Date.now();

    // Sobrescreve um pendente anterior do mesmo e-mail/ocorrência (o código antigo deixa de valer)
    await store.set(COL_PENDENTES, subId, {
      ocorrenciaId,
      email_cifrado: encryptEmail(event, email, subId),
      codigo_hash: codeHashFor(event, subId, code),
      codigo_expira_em: now + CODE_TTL_MS,
      tentativas: 0,
      cancel_token_hash: cancelHashFor(event, subId, cancelToken),
      criado_em: new Date(now),
      expira_em: new Date(now + PENDING_TTL_MS)
    });

    // Token no fragmento (#) da URL: não vai para logs de servidor nem para o cabeçalho Referer
    const cancelUrl = `${getLinkOrigin(event)}/multei/cancelar-aviso#t=${subId}.${cancelToken}`;
    const content = buildCodeEmail({
      local: formatLocal(oc),
      dataRegistro: formatDateBr(oc.dataRegistro),
      code,
      cancelUrl
    });
    await deliverEmail(event, email, content, `código ${code} · cancelar: ${cancelUrl}`);

    return { ok: true, emailMascarado: maskEmail(email) };
  });
});
