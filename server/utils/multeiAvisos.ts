import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { H3Event } from 'h3';
import { createError, getRequestHeader, getRequestIP, getRequestURL, readRawBody } from 'h3';
import {
  firestoreCreate,
  firestoreDelete,
  firestoreGet,
  firestoreQueryEquals,
  firestoreSet,
  firestoreUpdate,
  gmailSendAndTrash,
  GoogleServiceUnavailableError,
  isSafeDocId,
  type PlainFieldValue
} from './multeiGoogle';
import { verifyFirebaseIdTokenJwt } from './multeiAdminAuth';

/**
 * Núcleo do recurso "Me avise quando resolver" (proposta_aviso_resolucao.md).
 *
 * Coleções privadas (o app NÃO lê nem grava; só o servidor, com a conta de serviço):
 * - avisos_resolucao_pendentes: código PIN aguardando confirmação (TTL 24 h em `expira_em`)
 * - avisos_resolucao:           inscrições confirmadas (TTL 12 meses em `expira_em`)
 * - avisos_resolucao_limites:   contadores anti-abuso (TTL 24 h em `expira_em`)
 * - avisos_resolucao_envios:    marca de idempotência do disparo (TTL 12 meses em `expira_em`)
 *
 * Os e-mails ficam cifrados (AES-256-GCM); deduplicação e IDs usam HMAC com segredo do servidor.
 * Nada aqui pode registrar e-mails, códigos, tokens ou credenciais nos logs.
 */

export const COL_PENDENTES = 'avisos_resolucao_pendentes';
export const COL_INSCRICOES = 'avisos_resolucao';
export const COL_LIMITES = 'avisos_resolucao_limites';
export const COL_ENVIOS = 'avisos_resolucao_envios';

export const CODE_TTL_MS = 15 * 60 * 1000;
export const CODE_MAX_ATTEMPTS = 5;
export const PENDING_TTL_MS = 24 * 60 * 60 * 1000;
export const SUBSCRIPTION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
export const DEFAULT_SENDER = 'multei@valepcd.com.br';
const PUBLIC_SITE_ORIGIN = 'https://www.valepcd.com.br';

// ---------------------------------------------------------------------------
// Ambiente (modo de teste local com mock)
// ---------------------------------------------------------------------------

/** Mesma regra do painel: mock só fora de produção (flag ou host local). */
export function isMulteiMockRequest(event: H3Event): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  const config = useRuntimeConfig(event);
  const rawMockFlag = String(config.public?.useFirebaseMock || '').trim().toLowerCase();
  if (rawMockFlag === 'false' || rawMockFlag === '0') return false;
  const reqHost = String(getRequestHeader(event, 'host') || '').split(':')[0].trim().toLowerCase();
  const isLocalDevHost = reqHost === 'localhost' || reqHost === '127.0.0.1' || reqHost === '[::1]';
  return rawMockFlag === 'true' || rawMockFlag === '1' || isLocalDevHost;
}

export function serviceUnavailable(): never {
  throw createError({
    statusCode: 503,
    statusMessage: 'O aviso por e-mail está temporariamente indisponível. Tente novamente mais tarde.'
  });
}

// ---------------------------------------------------------------------------
// Segredos e criptografia
// ---------------------------------------------------------------------------

let ephemeralDevKeys: { enc: Buffer; hmac: Buffer } | null = null;

function getKeys(event: H3Event): { enc: Buffer; hmac: Buffer } {
  const config = useRuntimeConfig(event);
  const encRaw = String(config.multeiAvisosEncKey || '').trim();
  const hmacRaw = String(config.multeiAvisosHmacKey || '').trim();
  if (encRaw && hmacRaw) {
    const enc = Buffer.from(encRaw, 'base64');
    const hmac = Buffer.from(hmacRaw, 'base64');
    if (enc.length === 32 && hmac.length >= 32) return { enc, hmac };
    console.error('[multei-avisos] Chaves de cifra/HMAC com tamanho inválido.');
    serviceUnavailable();
  }
  if (isMulteiMockRequest(event)) {
    if (!ephemeralDevKeys) {
      console.warn(
        '[multei-avisos] Chaves ausentes: usando chaves EFÊMERAS de desenvolvimento (somente teste local; dados não sobrevivem a reinícios).'
      );
      ephemeralDevKeys = { enc: randomBytes(32), hmac: randomBytes(32) };
    }
    return ephemeralDevKeys;
  }
  // Falha fechada em produção
  console.error('[multei-avisos] MULTEI_AVISOS_ENC_KEY / MULTEI_AVISOS_HMAC_KEY não configuradas.');
  serviceUnavailable();
}

export function hmacHex(event: H3Event, input: string): string {
  return createHmac('sha256', getKeys(event).hmac).update(input, 'utf8').digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

/** AES-256-GCM com AAD = ID da inscrição (amarra o texto cifrado ao documento). */
export function encryptEmail(event: H3Event, email: string, aad: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getKeys(event).enc, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([cipher.update(email, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64url'), tag.toString('base64url'), ct.toString('base64url')].join('.');
}

export function decryptEmail(event: H3Event, payload: string, aad: string): string {
  const [version, ivB64, tagB64, ctB64] = String(payload || '').split('.');
  if (version !== 'v1' || !ivB64 || !tagB64 || !ctB64) throw new Error('Formato cifrado inválido.');
  const decipher = createDecipheriv('aes-256-gcm', getKeys(event).enc, Buffer.from(ivB64, 'base64url'));
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64url')), decipher.final()]).toString('utf8');
}

export const generateCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
export const generateCancelToken = () => randomBytes(24).toString('base64url');

export const subscriptionIdFor = (event: H3Event, ocorrenciaId: string, email: string) =>
  hmacHex(event, `sub|${ocorrenciaId}|${email}`).slice(0, 40);
export const codeHashFor = (event: H3Event, subId: string, code: string) => hmacHex(event, `code|${subId}|${code}`);
export const cancelHashFor = (event: H3Event, subId: string, token: string) =>
  hmacHex(event, `cancel|${subId}|${token}`);

// ---------------------------------------------------------------------------
// Validação de entrada
// ---------------------------------------------------------------------------

const EMAIL_RE =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function normalizeEmailOrThrow(raw: unknown): string {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    throw createError({ statusCode: 400, statusMessage: 'Informe um e-mail válido.' });
  }
  return email;
}

export function validateOcorrenciaIdOrThrow(raw: unknown): string {
  const id = String(raw ?? '').trim();
  if (!isSafeDocId(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Ocorrência inválida.' });
  }
  return id;
}

/** Lê o corpo JSON com limite de tamanho (evita abuso de memória). */
export async function readJsonBodyLimited<T = Record<string, unknown>>(event: H3Event, maxBytes = 8192): Promise<T> {
  const declared = Number(getRequestHeader(event, 'content-length') || 0);
  if (declared > maxBytes) {
    throw createError({ statusCode: 413, statusMessage: 'Requisição muito grande.' });
  }
  const raw = (await readRawBody(event, 'utf8')) || '';
  if (raw.length > maxBytes) {
    throw createError({ statusCode: 413, statusMessage: 'Requisição muito grande.' });
  }
  try {
    const parsed = JSON.parse(raw || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not object');
    return parsed as T;
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Requisição inválida.' });
  }
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!user || !domain) return '•••';
  return `${user.slice(0, 1)}•••@${domain}`;
}

export function applyNoStoreHeaders(event: H3Event) {
  event.node.res.setHeader('Cache-Control', 'no-store');
  event.node.res.setHeader('X-Content-Type-Options', 'nosniff');
}

// ---------------------------------------------------------------------------
// Armazenamento (Firestore real ou memória no modo de teste local)
// ---------------------------------------------------------------------------

export interface AvisosStore {
  get(col: string, id: string): Promise<Record<string, any> | null>;
  create(col: string, id: string, data: Record<string, PlainFieldValue>): Promise<boolean>;
  set(col: string, id: string, data: Record<string, PlainFieldValue>): Promise<void>;
  update(col: string, id: string, data: Record<string, PlainFieldValue>): Promise<void>;
  remove(col: string, id: string, mustExist?: boolean): Promise<boolean>;
  queryByOcorrencia(col: string, ocorrenciaId: string, limit: number): Promise<Array<{ id: string; data: Record<string, any> }>>;
}

const memoryDb = new Map<string, Map<string, Record<string, any>>>();
const memCol = (col: string) => {
  if (!memoryDb.has(col)) memoryDb.set(col, new Map());
  return memoryDb.get(col)!;
};
const toPlain = (data: Record<string, PlainFieldValue>) => {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) out[k] = v instanceof Date ? v.toISOString() : v;
  return out;
};

const memoryStore: AvisosStore = {
  async get(col, id) {
    return memCol(col).get(id) ?? null;
  },
  async create(col, id, data) {
    if (memCol(col).has(id)) return false;
    memCol(col).set(id, toPlain(data));
    return true;
  },
  async set(col, id, data) {
    memCol(col).set(id, toPlain(data));
  },
  async update(col, id, data) {
    const cur = memCol(col).get(id);
    if (!cur) throw new Error('not found');
    memCol(col).set(id, { ...cur, ...toPlain(data) });
  },
  async remove(col, id) {
    return memCol(col).delete(id);
  },
  async queryByOcorrencia(col, ocorrenciaId, limit) {
    return Array.from(memCol(col).entries())
      .filter(([, d]) => d.ocorrenciaId === ocorrenciaId)
      .slice(0, limit)
      .map(([id, data]) => ({ id, data }));
  }
};

const firestoreStore: AvisosStore = {
  get: firestoreGet,
  create: firestoreCreate,
  set: firestoreSet,
  update: firestoreUpdate,
  remove: firestoreDelete,
  queryByOcorrencia: (col, ocorrenciaId, limit) => firestoreQueryEquals(col, 'ocorrenciaId', ocorrenciaId, limit)
};

export const getAvisosStore = (event: H3Event): AvisosStore =>
  isMulteiMockRequest(event) ? memoryStore : firestoreStore;

/** Converte falhas de infraestrutura em resposta genérica (sem detalhes ao usuário). */
export async function withInfraGuard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: any) {
    if (err?.statusCode) throw err;
    if (err instanceof GoogleServiceUnavailableError) {
      console.error('[multei-avisos] Serviço Google indisponível:', err.message);
    } else {
      console.error('[multei-avisos] Falha interna:', err?.message || 'erro_desconhecido');
    }
    serviceUnavailable();
  }
}

// ---------------------------------------------------------------------------
// Limites anti-abuso persistentes (Vercel não compartilha memória entre execuções)
// ---------------------------------------------------------------------------

/**
 * Janela fixa por chave (HMAC da chave → nenhum e-mail/IP em claro no banco).
 * Leitura-e-gravação não atômica: em concorrência extrema pode passar 1 a mais (aceitável aqui).
 */
export async function enforcePersistentLimit(
  event: H3Event,
  scope: string,
  key: string,
  max: number,
  windowMs: number
): Promise<void> {
  const store = getAvisosStore(event);
  const id = hmacHex(event, `limit|${scope}|${key}`).slice(0, 40);
  const now = Date.now();
  const cur = await store.get(COL_LIMITES, id);
  const windowStart = Number(cur?.janela_inicio || 0);
  if (!cur || now - windowStart >= windowMs) {
    await store.set(COL_LIMITES, id, {
      contagem: 1,
      janela_inicio: now,
      expira_em: new Date(now + Math.max(windowMs, PENDING_TTL_MS))
    });
    return;
  }
  const count = Number(cur.contagem || 0);
  if (count >= max) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Muitas solicitações. Aguarde um pouco e tente novamente.'
    });
  }
  await store.update(COL_LIMITES, id, { contagem: count + 1 });
}

export const getClientIp = (event: H3Event) => getRequestIP(event, { xForwardedFor: true }) || 'unknown';

// ---------------------------------------------------------------------------
// Cloudflare Turnstile (anti-robô)
// ---------------------------------------------------------------------------

export async function verifyTurnstileOrThrow(event: H3Event, token: unknown): Promise<void> {
  const config = useRuntimeConfig(event);
  const secret = String(config.turnstileSecretKey || '').trim();
  if (!secret) {
    if (isMulteiMockRequest(event)) {
      console.warn('[multei-avisos] TURNSTILE_SECRET_KEY ausente: verificação anti-robô ignorada no teste local.');
      return;
    }
    console.error('[multei-avisos] TURNSTILE_SECRET_KEY não configurada.');
    serviceUnavailable();
  }
  const value = String(token ?? '');
  if (!value || value.length > 2048) {
    throw createError({ statusCode: 403, statusMessage: 'Confirme que você não é um robô e tente novamente.' });
  }
  let ok = false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: value, remoteip: getClientIp(event) }).toString()
    });
    const data = (await res.json()) as { success?: boolean };
    ok = res.ok && data.success === true;
  } catch {
    ok = false;
  }
  if (!ok) {
    throw createError({ statusCode: 403, statusMessage: 'Confirme que você não é um robô e tente novamente.' });
  }
}

// ---------------------------------------------------------------------------
// Ocorrência (leitura server-side)
// ---------------------------------------------------------------------------

export interface OcorrenciaResumo {
  id: string;
  natureza: string;
  ativo: boolean;
  resolvido: boolean;
  dataRegistro: string;
  dataResolucao: string;
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;
  latitude: number;
  longitude: number;
}

const truthy = (v: unknown) => v === true || String(v).toLowerCase() === 'true';

export async function loadOcorrencia(event: H3Event, ocorrenciaId: string): Promise<OcorrenciaResumo | null> {
  if (isMulteiMockRequest(event)) {
    // Teste local: o mock do Firebase vive no navegador, então usamos dados fictícios
    return {
      id: ocorrenciaId,
      natureza: 'urbana',
      ativo: true,
      resolvido: true,
      dataRegistro: new Date(Date.now() - 7 * 86400000).toISOString(),
      dataResolucao: new Date().toISOString(),
      rua: 'Rua de Teste',
      bairro: 'Centro',
      cidade: 'Cidade Teste',
      estado: 'SP',
      latitude: -23.55,
      longitude: -46.63
    };
  }
  const d = await firestoreGet('ocorrencias', ocorrenciaId);
  if (!d) return null;
  const ativo = d.ativo === undefined || d.ativo === '' ? true : truthy(d.ativo);
  const resolvido =
    truthy(d.resolvido) || String(d.status_resolucao || '').toLowerCase() === 'resolvido';
  return {
    id: ocorrenciaId,
    natureza: String(d.natureza || ''),
    ativo,
    resolvido,
    dataRegistro: String(d.data || d.timestamp || ''),
    dataResolucao: String(d.data_resolucao || ''),
    rua: String(d.rua || '').slice(0, 160),
    bairro: String(d.bairro || '').slice(0, 120),
    cidade: String(d.cidade || '').slice(0, 120),
    estado: String(d.estado || '').slice(0, 40),
    latitude: Number(d.latitude ?? d.lat ?? 0),
    longitude: Number(d.longitude ?? d.lng ?? 0)
  };
}

export function formatLocal(oc: OcorrenciaResumo): string {
  const cityUf = [oc.cidade, oc.estado].filter(Boolean).join('/');
  return [oc.rua, oc.bairro, cityUf].filter(Boolean).join(', ') || 'local informado no mapa';
}

export function formatDateBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(d);
}

export function buildMapLink(oc: OcorrenciaResumo): string {
  if (!Number.isFinite(oc.latitude) || !Number.isFinite(oc.longitude) || (!oc.latitude && !oc.longitude)) {
    return `${PUBLIC_SITE_ORIGIN}/multei`;
  }
  return `${PUBLIC_SITE_ORIGIN}/multei?lat=${oc.latitude.toFixed(6)}&lng=${oc.longitude.toFixed(6)}`;
}

/** Origem dos links enviados por e-mail: o site oficial em produção; o host local no teste. */
export function getLinkOrigin(event: H3Event): string {
  if (isMulteiMockRequest(event)) return getRequestURL(event).origin;
  return PUBLIC_SITE_ORIGIN;
}

// ---------------------------------------------------------------------------
// Usuário do painel (admin ou parceria)
// ---------------------------------------------------------------------------

export interface PanelUser {
  uid: string;
  role: 'admin' | 'parceria';
  cidade: string;
  estado: string;
}

export const normalizeCityKey = (v: string) =>
  String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export async function requirePanelUser(event: H3Event): Promise<PanelUser> {
  const authHeader = getRequestHeader(event, 'authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || token.length > 8192) {
    throw createError({ statusCode: 401, statusMessage: 'Faça login novamente no painel.' });
  }
  if (isMulteiMockRequest(event) && token === 'mock-admin-token') {
    return { uid: 'mock-admin', role: 'admin', cidade: '', estado: '' };
  }
  const config = useRuntimeConfig(event);
  const projectId = String(config.public?.firebaseProjectId || process.env.FIREBASE_PROJECT_ID || '').trim();
  if (!projectId) serviceUnavailable();

  const verified = await verifyFirebaseIdTokenJwt(token, projectId);

  const lower = (raw: Record<string, any> | null) => {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(raw || {})) out[k.trim().toLowerCase()] = v;
    return out;
  };

  let profile = lower(await withInfraGuard(() => firestoreGet('usuarios', verified.uid)));
  if (!Object.keys(profile).length && verified.email) {
    const rows = await withInfraGuard(() => firestoreQueryEquals('usuarios', 'email', verified.email, 1));
    profile = lower(rows[0]?.data || null);
  }
  if (!Object.keys(profile).length) {
    throw createError({ statusCode: 403, statusMessage: 'Perfil do painel não encontrado.' });
  }
  if (profile.ativo === false || String(profile.ativo).toLowerCase() === 'false') {
    throw createError({ statusCode: 403, statusMessage: 'Conta do painel desativada.' });
  }
  const rawRole = String(profile.role || profile.tipo || profile.cargo || profile.perfil || 'admin')
    .trim()
    .toLowerCase();
  return {
    uid: verified.uid,
    role: rawRole === 'parceria' || rawRole === 'parceiro' ? 'parceria' : 'admin',
    cidade: String(profile.cidade || ''),
    estado: String(profile.estado || '')
  };
}

/** Parceria só pode agir sobre ocorrências da própria cidade (autorização no servidor). */
export function assertPanelUserCanActOn(user: PanelUser, oc: OcorrenciaResumo): void {
  if (user.role === 'admin') return;
  const sameCity = normalizeCityKey(user.cidade) && normalizeCityKey(user.cidade) === normalizeCityKey(oc.cidade);
  const ufOk =
    !user.estado || !oc.estado || normalizeCityKey(user.estado) === normalizeCityKey(oc.estado) ||
    normalizeCityKey(oc.estado).length > 2; // estado gravado por extenso em dados antigos
  if (!sameCity || !ufOk) {
    throw createError({ statusCode: 403, statusMessage: 'Sem permissão para esta ocorrência.' });
  }
}

// ---------------------------------------------------------------------------
// E-mail (MIME + HTML com escape de todos os dados dinâmicos)
// ---------------------------------------------------------------------------

export const escapeHtml = (value: string) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const encodeHeaderWord = (text: string) => `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;
const wrapBase64 = (text: string) =>
  (Buffer.from(text, 'utf8').toString('base64').match(/.{1,76}/g) || []).join('\r\n');

export function buildMimeMessage(opts: {
  sender: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): string {
  // `to` já foi validado por EMAIL_RE (sem CR/LF) → sem injeção de cabeçalho
  if (/[\r\n]/.test(opts.to) || /[\r\n]/.test(opts.sender)) throw new Error('Cabeçalho inválido.');
  const boundary = `mlt_${randomBytes(12).toString('hex')}`;
  return [
    `From: ${encodeHeaderWord('Multei – Vale PCD')} <${opts.sender}>`,
    `Reply-To: ${opts.sender}`,
    `To: <${opts.to}>`,
    `Subject: ${encodeHeaderWord(opts.subject)}`,
    'MIME-Version: 1.0',
    `Date: ${new Date().toUTCString()}`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(opts.text),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(opts.html),
    `--${boundary}--`,
    ''
  ].join('\r\n');
}

const emailShell = (inner: string) => `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f7;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;padding:28px 24px;">
<tr><td>
<p style="margin:0 0 18px;font-size:13px;font-weight:bold;letter-spacing:.5px;color:#86007D;text-transform:uppercase;">Multei – Vale PCD</p>
${inner}
</td></tr></table>
</td></tr></table>
</body></html>`;

export function buildCodeEmail(opts: {
  local: string;
  dataRegistro: string;
  code: string;
  cancelUrl: string;
}): { subject: string; text: string; html: string } {
  const subject = 'Seu código para acompanhar a ocorrência';
  const quando = opts.dataRegistro ? `, registrada em ${opts.dataRegistro}` : '';
  const text = [
    'Olá!',
    '',
    `Você pediu para acompanhar a resolução da ocorrência de mobilidade urbana em ${opts.local}${quando}.`,
    '',
    `Seu código de confirmação é: ${opts.code}`,
    '(válido por 15 minutos)',
    '',
    'Depois de confirmar com o código, se quiser cancelar o acompanhamento, acesse:',
    opts.cancelUrl,
    '',
    'Se não foi você, ignore este e-mail: sem a confirmação, nenhum dado fica guardado.',
    '',
    'Seu e-mail será usado só para este aviso e excluído após o envio ou em até 12 meses.',
    'Dúvidas: multei@valepcd.com.br'
  ].join('\n');
  const html = emailShell(`
<p style="margin:0 0 12px;font-size:16px;">Olá!</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.55;">Você pediu para acompanhar a resolução da ocorrência de mobilidade urbana em <strong>${escapeHtml(opts.local)}</strong>${escapeHtml(quando)}.</p>
<p style="margin:0 0 6px;font-size:14px;">Seu código de confirmação é:</p>
<p style="margin:0 0 6px;font-size:32px;font-weight:bold;letter-spacing:8px;color:#86007D;">${escapeHtml(opts.code)}</p>
<p style="margin:0 0 20px;font-size:13px;color:#475569;">(válido por 15 minutos)</p>
<p style="margin:0 0 16px;font-size:14px;line-height:1.55;">Depois de confirmar com o código, se quiser cancelar o acompanhamento, basta clicar em <a href="${escapeHtml(opts.cancelUrl)}" style="color:#86007D;font-weight:bold;">Cancelar aviso</a>.</p>
<p style="margin:0 0 8px;font-size:13px;color:#475569;line-height:1.5;">Se não foi você, ignore este e-mail: sem a confirmação, nenhum dado fica guardado.</p>
<p style="margin:0;font-size:13px;color:#475569;line-height:1.5;">Seu e-mail será usado só para este aviso e excluído após o envio ou em até 12 meses. Dúvidas: multei@valepcd.com.br</p>`);
  return { subject, text, html };
}

export function buildResolutionEmail(opts: {
  local: string;
  dataResolucao: string;
  origem: string;
  mapUrl: string;
  cardUrl: string;
}): { subject: string; text: string; html: string } {
  const subject = 'Resolução de ocorrência';
  const quando = opts.dataResolucao ? ` em ${opts.dataResolucao}` : '';
  const text = [
    `A ocorrência de mobilidade urbana que você acompanha em ${opts.local} foi marcada como resolvida${quando}, ${opts.origem}.`,
    '',
    `Ver no mapa: ${opts.mapUrl}`,
    '',
    'Você recebeu este aviso porque pediu para acompanhar esta ocorrência. Seu e-mail já foi excluído.',
    'Dúvidas: multei@valepcd.com.br'
  ].join('\n');
  const cardBlock = opts.cardUrl
    ? `<p style="margin:0 0 20px;text-align:center;"><img src="${escapeHtml(opts.cardUrl)}" alt="Antes e depois da ocorrência resolvida" width="320" style="max-width:100%;height:auto;border-radius:12px;border:1px solid #e2e8f0;"></p>`
    : '';
  const html = emailShell(`
<p style="margin:0 0 18px;font-size:15px;line-height:1.55;">A ocorrência de mobilidade urbana que você acompanha em <strong>${escapeHtml(opts.local)}</strong> foi marcada como resolvida${escapeHtml(quando)}, ${escapeHtml(opts.origem)}.</p>
${cardBlock}
<p style="margin:0 0 24px;text-align:center;"><a href="${escapeHtml(opts.mapUrl)}" style="display:inline-block;background:#86007D;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;">Ver no mapa</a></p>
<p style="margin:0;font-size:13px;color:#475569;line-height:1.5;">Você recebeu este aviso porque pediu para acompanhar esta ocorrência. Seu e-mail já foi excluído. Dúvidas: multei@valepcd.com.br</p>`);
  return { subject, text, html };
}

/** Envia (Gmail real) ou, no teste local, apenas registra que haveria envio. */
export async function deliverEmail(
  event: H3Event,
  to: string,
  content: { subject: string; text: string; html: string },
  devPreview?: string
): Promise<void> {
  const config = useRuntimeConfig(event);
  const sender = String(config.multeiMailSender || DEFAULT_SENDER).trim();
  if (isMulteiMockRequest(event)) {
    // Somente teste local (NODE_ENV != production): mostra o necessário para testar o fluxo
    console.info(`[multei-avisos][teste local] E-mail "${content.subject}" para ${maskEmail(to)}${devPreview ? ` · ${devPreview}` : ''}`);
    return;
  }
  const mime = buildMimeMessage({ sender, to, ...content });
  await gmailSendAndTrash(mime, sender);
}

// ---------------------------------------------------------------------------
// Cartão de compartilhamento (URL do Storage do próprio projeto)
// ---------------------------------------------------------------------------

/** Aceita apenas URLs de download do bucket do projeto, nas pastas de cartões. */
export function sanitizeCardUrl(event: H3Event, raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (!value || value.length > 2048) return '';
  try {
    const url = new URL(value);
    const config = useRuntimeConfig(event);
    const bucket = String(config.public?.firebaseStorageBucket || '').trim();
    if (url.protocol !== 'https:' || url.hostname !== 'firebasestorage.googleapis.com' || !bucket) return '';
    const match = url.pathname.match(/^\/v0\/b\/([^/]+)\/o\/([^/]+)$/);
    if (!match || decodeURIComponent(match[1]) !== bucket) return '';
    const objectPath = decodeURIComponent(match[2]);
    if (!/^(share_cards\/|ocorrencias\/share_card_)[A-Za-z0-9_-]{1,160}\.jpg$/.test(objectPath)) return '';
    return url.toString();
  } catch {
    return '';
  }
}
