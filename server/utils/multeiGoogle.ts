import { createSign } from 'node:crypto';

/**
 * Acesso server-side às APIs do Google com a conta de serviço do Multei (sem dependências npm):
 * - Firestore (REST) com o papel IAM da própria conta de serviço (ignora as regras do cliente);
 * - Gmail API em nome de `multei@valepcd.com.br` via delegação em todo o domínio (Workspace).
 *
 * A credencial vem SOMENTE da variável de ambiente `MULTEI_GOOGLE_SA_JSON_B64` (JSON da conta de
 * serviço em base64). Nunca registrar a credencial, os tokens de acesso ou os e-mails nos logs.
 */

interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  project_id?: string;
  token_uri?: string;
}

export type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null };

export interface FirestoreRestDocument {
  name?: string;
  fields?: Record<string, any>;
  updateTime?: string;
}

export type PlainFieldValue = string | number | boolean | Date | null;

const GOOGLE_TOKEN_URI = 'https://oauth2.googleapis.com/token';
const FIRESTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';
// Escopos mínimos: enviar e mover a cópia enviada para a lixeira (opção A da proposta)
export const GMAIL_SCOPES = 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.modify';

let cachedCredentials: ServiceAccountCredentials | null = null;
const accessTokenCache = new Map<string, { token: string; expiresAt: number }>();

export class GoogleServiceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleServiceUnavailableError';
  }
}

export function getServiceAccountCredentials(): ServiceAccountCredentials {
  if (cachedCredentials) return cachedCredentials;
  const config = useRuntimeConfig();
  const raw = String(config.multeiGoogleSaJson || '').trim();
  if (!raw) {
    throw new GoogleServiceUnavailableError('Credencial da conta de serviço não configurada.');
  }
  let parsed: ServiceAccountCredentials;
  try {
    const jsonText = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    parsed = JSON.parse(jsonText);
  } catch {
    throw new GoogleServiceUnavailableError('Credencial da conta de serviço inválida.');
  }
  if (!parsed?.client_email || !parsed?.private_key) {
    throw new GoogleServiceUnavailableError('Credencial da conta de serviço incompleta.');
  }
  cachedCredentials = parsed;
  return parsed;
}

const base64Url = (input: Buffer | string) =>
  Buffer.from(input).toString('base64').replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_');

/** Obtém um token OAuth2 da conta de serviço (opcionalmente agindo como `subject` via delegação). */
export async function getGoogleAccessToken(scope: string, subject?: string): Promise<string> {
  const cacheKey = `${scope}|${subject || ''}`;
  const cached = accessTokenCache.get(cacheKey);
  const now = Date.now();
  if (cached && cached.expiresAt - 60_000 > now) return cached.token;

  const creds = getServiceAccountCredentials();
  const iat = Math.floor(now / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims: Record<string, unknown> = {
    iss: creds.client_email,
    scope,
    aud: GOOGLE_TOKEN_URI,
    iat,
    exp: iat + 3600
  };
  if (subject) claims.sub = subject;

  const signingInput = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(claims))}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64Url(signer.sign(creds.private_key));
  const assertion = `${signingInput}.${signature}`;

  const res = await fetch(GOOGLE_TOKEN_URI, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    }).toString()
  });
  if (!res.ok) {
    // Não registrar o corpo (pode conter detalhes da credencial)
    throw new GoogleServiceUnavailableError(`Falha ao obter token Google (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new GoogleServiceUnavailableError('Resposta de token Google sem access_token.');
  }
  accessTokenCache.set(cacheKey, {
    token: data.access_token,
    expiresAt: now + Math.max(60, Number(data.expires_in || 3600)) * 1000
  });
  return data.access_token;
}

// ---------------------------------------------------------------------------
// Firestore REST
// ---------------------------------------------------------------------------

const getProjectId = (): string => {
  const config = useRuntimeConfig();
  const projectId = String(
    config.public?.firebaseProjectId || process.env.FIREBASE_PROJECT_ID || getServiceAccountCredentials().project_id || ''
  ).trim();
  if (!projectId) {
    throw new GoogleServiceUnavailableError('Projeto Firebase não configurado no servidor.');
  }
  return projectId;
};

const firestoreBase = () =>
  `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(getProjectId())}/databases/(default)/documents`;

/** Aceita apenas IDs de documento seguros (evita path traversal na URL do Firestore). */
export const isSafeDocId = (id: string) => /^[A-Za-z0-9_-]{1,128}$/.test(id);

const assertSafePath = (collection: string, id?: string) => {
  if (!/^[a-z_]{1,64}$/.test(collection)) throw new Error('Coleção inválida.');
  if (id !== undefined && !isSafeDocId(id)) throw new Error('ID de documento inválido.');
};

export function encodeFirestoreValue(value: PlainFieldValue): FirestoreValue {
  if (value === null) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  return { stringValue: String(value) };
}

export function encodeFirestoreFields(data: Record<string, PlainFieldValue>) {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    fields[k] = encodeFirestoreValue(v);
  }
  return fields;
}

export function decodeFirestoreFields(doc?: FirestoreRestDocument | null): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, raw] of Object.entries(doc?.fields || {})) {
    const v = raw as Record<string, any>;
    if ('stringValue' in v) out[k] = v.stringValue;
    else if ('integerValue' in v) out[k] = Number(v.integerValue);
    else if ('doubleValue' in v) out[k] = Number(v.doubleValue);
    else if ('booleanValue' in v) out[k] = Boolean(v.booleanValue);
    else if ('timestampValue' in v) out[k] = String(v.timestampValue);
    else if ('nullValue' in v) out[k] = null;
  }
  return out;
}

async function firestoreFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getGoogleAccessToken(FIRESTORE_SCOPE);
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {})
    }
  });
}

export async function firestoreGet(collection: string, id: string): Promise<Record<string, any> | null> {
  assertSafePath(collection, id);
  const res = await firestoreFetch(`${firestoreBase()}/${collection}/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore GET falhou (HTTP ${res.status}).`);
  return decodeFirestoreFields((await res.json()) as FirestoreRestDocument);
}

/** Cria o documento somente se ele ainda não existir. Retorna `false` se já existia. */
export async function firestoreCreate(
  collection: string,
  id: string,
  data: Record<string, PlainFieldValue>
): Promise<boolean> {
  assertSafePath(collection, id);
  const res = await firestoreFetch(
    `${firestoreBase()}/${collection}?documentId=${encodeURIComponent(id)}`,
    { method: 'POST', body: JSON.stringify({ fields: encodeFirestoreFields(data) }) }
  );
  if (res.status === 409) return false;
  if (!res.ok) throw new Error(`Firestore CREATE falhou (HTTP ${res.status}).`);
  return true;
}

/** Grava o documento inteiro (substitui o conteúdo anterior). */
export async function firestoreSet(
  collection: string,
  id: string,
  data: Record<string, PlainFieldValue>
): Promise<void> {
  assertSafePath(collection, id);
  const res = await firestoreFetch(`${firestoreBase()}/${collection}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFirestoreFields(data) })
  });
  if (!res.ok) throw new Error(`Firestore SET falhou (HTTP ${res.status}).`);
}

/** Atualiza apenas os campos informados (o documento precisa existir). */
export async function firestoreUpdate(
  collection: string,
  id: string,
  data: Record<string, PlainFieldValue>
): Promise<void> {
  assertSafePath(collection, id);
  const params = new URLSearchParams();
  for (const key of Object.keys(data)) params.append('updateMask.fieldPaths', key);
  params.append('currentDocument.exists', 'true');
  const res = await firestoreFetch(`${firestoreBase()}/${collection}/${id}?${params.toString()}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFirestoreFields(data) })
  });
  if (!res.ok) throw new Error(`Firestore UPDATE falhou (HTTP ${res.status}).`);
}

/**
 * Exclui o documento. Com `mustExist`, só tem sucesso se ele ainda existia (usado como "reserva"
 * atômica para não enviar o mesmo e-mail duas vezes em execuções concorrentes).
 */
export async function firestoreDelete(collection: string, id: string, mustExist = false): Promise<boolean> {
  assertSafePath(collection, id);
  const qs = mustExist ? '?currentDocument.exists=true' : '';
  const res = await firestoreFetch(`${firestoreBase()}/${collection}/${id}${qs}`, { method: 'DELETE' });
  if (res.status === 404 || res.status === 400 || res.status === 412) return false;
  if (!res.ok) throw new Error(`Firestore DELETE falhou (HTTP ${res.status}).`);
  return true;
}

/** Lista documentos de uma coleção com `campo == valor` (string). */
export async function firestoreQueryEquals(
  collection: string,
  field: string,
  value: string,
  limit = 25
): Promise<Array<{ id: string; data: Record<string, any> }>> {
  assertSafePath(collection);
  if (!/^[a-zA-Z_]{1,64}$/.test(field)) throw new Error('Campo inválido.');
  const res = await firestoreFetch(`${firestoreBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        where: {
          fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } }
        },
        limit: Math.max(1, Math.min(100, limit))
      }
    })
  });
  if (!res.ok) throw new Error(`Firestore QUERY falhou (HTTP ${res.status}).`);
  const rows = (await res.json()) as Array<{ document?: FirestoreRestDocument }>;
  return rows
    .filter((r) => r.document?.name)
    .map((r) => ({
      id: String(r.document!.name).split('/').pop() || '',
      data: decodeFirestoreFields(r.document)
    }));
}

/**
 * Soma `delta` ao campo numérico de um documento de forma atômica (cria o documento se não existir)
 * e devolve o valor já atualizado. Seguro com várias execuções ao mesmo tempo.
 */
export async function firestoreIncrement(
  collection: string,
  id: string,
  field: string,
  delta = 1
): Promise<number> {
  assertSafePath(collection, id);
  if (!/^[a-zA-Z_]{1,64}$/.test(field)) throw new Error('Campo inválido.');
  const base = firestoreBase();
  const documentName = `${base.replace('https://firestore.googleapis.com/v1/', '')}/${collection}/${id}`;
  const res = await firestoreFetch(`${base}:commit`, {
    method: 'POST',
    body: JSON.stringify({
      writes: [
        {
          transform: {
            document: documentName,
            fieldTransforms: [{ fieldPath: field, increment: { integerValue: String(Math.trunc(delta)) } }]
          }
        }
      ]
    })
  });
  if (!res.ok) throw new Error(`Firestore INCREMENT falhou (HTTP ${res.status}).`);
  const data = (await res.json()) as {
    writeResults?: Array<{ transformResults?: Array<{ integerValue?: string; doubleValue?: number }> }>;
  };
  const result = data.writeResults?.[0]?.transformResults?.[0];
  return Number(result?.integerValue ?? result?.doubleValue ?? 0);
}

/**
 * Incrementa atomicamente os contadores anônimos de instalação do PWA em `estatisticas/resumo`
 * (total + plataforma) em um único commit com timestamp do servidor, sem alterar outros campos.
 */
export async function firestoreIncrementPwaInstall(
  platform: 'android' | 'ios' | 'desktop'
): Promise<{ total: number; platformTotal: number }> {
  const platformField =
    platform === 'android'
      ? 'instalacoesAndroid'
      : platform === 'ios'
        ? 'instalacoesIos'
        : 'instalacoesDesktop';

  const base = firestoreBase();
  const documentName = `${base.replace('https://firestore.googleapis.com/v1/', '')}/estatisticas/resumo`;
  const res = await firestoreFetch(`${base}:commit`, {
    method: 'POST',
    body: JSON.stringify({
      writes: [
        {
          transform: {
            document: documentName,
            fieldTransforms: [
              { fieldPath: 'instalacoesApp', increment: { integerValue: '1' } },
              { fieldPath: platformField, increment: { integerValue: '1' } },
              { fieldPath: 'instalacoesUpdatedAt', setToServerValue: 'REQUEST_TIME' }
            ]
          }
        }
      ]
    })
  });
  if (!res.ok) throw new Error(`Firestore PWA INCREMENT falhou (HTTP ${res.status}).`);
  const data = (await res.json()) as {
    writeResults?: Array<{ transformResults?: Array<{ integerValue?: string; doubleValue?: number }> }>;
  };
  const results = data.writeResults?.[0]?.transformResults || [];
  const total = Number(results[0]?.integerValue ?? results[0]?.doubleValue ?? 0);
  const platformTotal = Number(results[1]?.integerValue ?? results[1]?.doubleValue ?? 0);
  return { total, platformTotal };
}

// ---------------------------------------------------------------------------
// Gmail API (Workspace, delegação em todo o domínio)
// ---------------------------------------------------------------------------

/** Envia a mensagem MIME (já montada) e move a cópia de "Enviados" para a lixeira. */
export async function gmailSendAndTrash(rawMime: string, sender: string): Promise<void> {
  const token = await getGoogleAccessToken(GMAIL_SCOPES, sender);
  const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: base64Url(rawMime) })
  });
  if (!sendRes.ok) {
    throw new Error(`Gmail send falhou (HTTP ${sendRes.status}).`);
  }
  const sent = (await sendRes.json()) as { id?: string };
  if (!sent.id || !/^[A-Za-z0-9]+$/.test(sent.id)) return;

  // Retenção (LGPD): a cópia em "Enviados" contém o e-mail do destinatário. A lixeira é esvaziada
  // automaticamente pelo Gmail em 30 dias. Falha aqui não deve bloquear o fluxo (o e-mail já saiu).
  try {
    await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${sent.id}/trash`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  } catch {
    console.warn('[multei-avisos] Não foi possível mover a cópia enviada para a lixeira.');
  }
}
