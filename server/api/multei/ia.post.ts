import {
  analyzeIncidentImage,
  analyzeSecondTrafficPhoto,
  compareVehicleDuplicityWithGemini,
  initializeGeminiClient
} from '../../../app/services/geminiService';
import {
  applyAdminApiSecurityHeaders,
  enforceAdminRateLimit,
  enforceSameOriginPostRequest
} from '../../utils/multeiAdminAuth';
import { firestoreIncrement } from '../../utils/multeiGoogle';

/**
 * Análise de fotos do Multei pela IA (Google Gemini), feita no servidor.
 * A chave paga fica só aqui (`GEMINI_API_KEY`) e nunca vai para o navegador.
 *
 * Ações permitidas (allow-list) — os prompts ficam no servidor, o navegador envia só as imagens:
 * - `analisar`: 1ª foto (infração de trânsito ou mobilidade urbana) / foto de resolução
 * - `segunda-foto`: 2ª foto da infração de trânsito
 * - `duplicidade`: compara a foto nova com uma ocorrência recente próxima
 *
 * TODO(security): o Multei é anônimo por definição (sem login). A proteção do endpoint é:
 * mesma origem, Origin obrigatório, limite por IP, limite diário global, tamanho máximo de imagem e ações fixas.
 */

// Imagens chegam reduzidas pelo navegador (geminiRemote.ts). Limites com folga, abaixo do teto
// de 4,5 MB por requisição das funções da Vercel.
const MAX_IMAGE_CHARS = 3_000_000;
const MAX_DUPLICITY_IMAGE_CHARS = 1_800_000;
const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

// Teto de gasto: limite diário de análises para o site inteiro (somado entre todos os servidores
// no Firestore, coleção `ia_uso_diario`, um documento por dia no horário de Brasília).
// Ajuste pela variável de ambiente MULTEI_IA_LIMITE_DIARIO na Vercel.
const DEFAULT_DAILY_LIMIT = 1500;
const DAILY_LIMIT_MSG =
  'O limite diário de análises do Multei foi atingido. Por favor, tente novamente amanhã.';

function getDailyLimit(): number {
  const raw = Number(process.env.MULTEI_IA_LIMITE_DIARIO || '');
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_DAILY_LIMIT;
}

function brazilDayKey(): string {
  // AAAA-MM-DD no fuso de Brasília
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

/** Conta a análise no total do dia. Retorna false quando o limite já foi atingido. */
async function consumeDailyQuota(): Promise<boolean> {
  try {
    const used = await firestoreIncrement('ia_uso_diario', brazilDayKey(), 'total', 1);
    if (used > getDailyLimit()) {
      console.warn(`[multei/ia] Limite diário atingido (${used}/${getDailyLimit()}).`);
      return false;
    }
    return true;
  } catch (err) {
    // Se o contador estiver indisponível, não bloqueia o registro (o limite por IP continua valendo)
    console.warn('[multei/ia] Contador diário indisponível:', err instanceof Error ? err.message : String(err));
    return true;
  }
}

function dailyLimitResult(action: unknown) {
  if (action === 'duplicidade') {
    return { isPossibleDuplicate: false, confidence: 'baixa', reason: DAILY_LIMIT_MSG, apiError: true };
  }
  if (action === 'segunda-foto') {
    return {
      isAiGenerated: false,
      isAppropriate: false,
      possibleCredential: false,
      vehiclePlate: '',
      plates: [],
      faces: [],
      rejectionReason: DAILY_LIMIT_MSG,
      apiError: true
    };
  }
  return {
    isAiGenerated: false,
    hasVehicle: false,
    isAppropriate: false,
    possibleCredential: false,
    isRearView: false,
    isUrbanEnvironment: false,
    hasTrafficInfractionVehicle: false,
    urbanDescription: '',
    rejectionReason: DAILY_LIMIT_MSG,
    plates: [],
    faces: [],
    verification: '',
    vehiclePlate: '',
    apiError: true
  };
}

let cachedClient: ReturnType<typeof initializeGeminiClient> = null;
let cachedKey = '';

function getClient() {
  const key = String(useRuntimeConfig().geminiServerApiKey || '').trim();
  if (!key) return null;
  if (!cachedClient || cachedKey !== key) {
    cachedClient = initializeGeminiClient(key);
    cachedKey = key;
  }
  return cachedClient;
}

function readImage(raw: unknown, maxChars: number): string {
  if (typeof raw !== 'string' || raw.length < 32 || raw.length > maxChars || !DATA_URL_RE.test(raw)) {
    throw createError({ statusCode: 400, statusMessage: 'Imagem inválida ou grande demais.' });
  }
  return raw;
}

export default defineEventHandler(async (event) => {
  applyAdminApiSecurityHeaders(event);
  enforceSameOriginPostRequest(event);

  // Navegadores sempre enviam Origin em POST via fetch: sem ele, não é o site.
  if (!getRequestHeader(event, 'origin')) {
    throw createError({ statusCode: 403, statusMessage: 'Origem da requisição não autorizada.' });
  }

  // Um registro usa no máximo ~6 chamadas (2 tentativas da 1ª foto, 2ª foto e comparações).
  enforceAdminRateLimit(event, 'multei-ia', 20, 60_000);

  const client = getClient();
  if (!client) {
    throw createError({ statusCode: 503, statusMessage: 'Serviço de análise indisponível no momento.' });
  }

  const body = await readBody<Record<string, unknown>>(event).catch(() => null);
  const action = body?.action;

  try {
    if (action === 'analisar') {
      const natureza = body?.natureza === 'urbana' ? 'urbana' : 'infracao_veicular';
      const imagem = readImage(body?.imagem, MAX_IMAGE_CHARS);
      if (!(await consumeDailyQuota())) return dailyLimitResult(action);
      return await analyzeIncidentImage(client, imagem, natureza);
    }

    if (action === 'segunda-foto') {
      const imagem = readImage(body?.imagem, MAX_IMAGE_CHARS);
      if (!(await consumeDailyQuota())) return dailyLimitResult(action);
      return await analyzeSecondTrafficPhoto(client, imagem);
    }

    if (action === 'duplicidade') {
      const anterior = readImage(body?.anterior, MAX_DUPLICITY_IMAGE_CHARS);
      const nova = readImage(body?.nova, MAX_DUPLICITY_IMAGE_CHARS);
      if (!(await consumeDailyQuota())) return dailyLimitResult(action);
      return await compareVehicleDuplicityWithGemini(client, anterior, nova);
    }
  } catch (err: any) {
    if (err?.statusCode) throw err;
    console.error('[multei/ia] Falha na análise:', err instanceof Error ? err.message : String(err));
    throw createError({ statusCode: 502, statusMessage: 'Falha temporária na análise. Tente novamente.' });
  }

  throw createError({ statusCode: 400, statusMessage: 'Ação inválida.' });
});
