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
 * mesma origem, Origin obrigatório, limite por IP, tamanho máximo de imagem e ações fixas.
 */

// Imagens chegam reduzidas pelo navegador (geminiRemote.ts). Limites com folga, abaixo do teto
// de 4,5 MB por requisição das funções da Vercel.
const MAX_IMAGE_CHARS = 3_000_000;
const MAX_DUPLICITY_IMAGE_CHARS = 1_800_000;
const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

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
      return await analyzeIncidentImage(client, imagem, natureza);
    }

    if (action === 'segunda-foto') {
      const imagem = readImage(body?.imagem, MAX_IMAGE_CHARS);
      return await analyzeSecondTrafficPhoto(client, imagem);
    }

    if (action === 'duplicidade') {
      const anterior = readImage(body?.anterior, MAX_DUPLICITY_IMAGE_CHARS);
      const nova = readImage(body?.nova, MAX_DUPLICITY_IMAGE_CHARS);
      return await compareVehicleDuplicityWithGemini(client, anterior, nova);
    }
  } catch (err: any) {
    if (err?.statusCode) throw err;
    console.error('[multei/ia] Falha na análise:', err instanceof Error ? err.message : String(err));
    throw createError({ statusCode: 502, statusMessage: 'Falha temporária na análise. Tente novamente.' });
  }

  throw createError({ statusCode: 400, statusMessage: 'Ação inválida.' });
});
