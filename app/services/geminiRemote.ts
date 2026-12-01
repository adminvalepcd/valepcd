/**
 * Cliente da análise de fotos por IA do Multei.
 * O navegador NÃO fala mais direto com o Google: envia a imagem (reduzida) para
 * `/api/multei/ia`, que guarda a chave paga e chama o Gemini no servidor.
 *
 * As funções mantêm a mesma assinatura das de `geminiService.ts` (o 1º parâmetro `client`
 * é ignorado), para que os componentes só troquem o import.
 */
import type {
  DuplicateComparisonResult,
  IncidentAnalysisResult,
  SecondTrafficPhotoAnalysisResult
} from '../types';

export { normalizeVehiclePlate } from './geminiService';

/** Marcador usado pelos componentes (`if (geminiClient)`): a análise está disponível. */
export type RemoteGeminiClient = { readonly remote: true };

export function initializeGeminiClient(): RemoteGeminiClient {
  return { remote: true };
}

const UNAVAILABLE_MSG =
  'Instabilidade temporária no serviço de IA (Google Gemini). Por favor, tente novamente em alguns instantes.';
const RATE_LIMIT_MSG = 'Muitas análises seguidas. Aguarde um minuto e tente novamente.';

// Lado maior das imagens enviadas. As caixas de rosto/placa voltam em coordenadas relativas
// (0 a 1000), então valem para a foto original mesmo com a imagem reduzida no envio.
const ANALYSIS_MAX_EDGE = 2048;
const DUPLICITY_MAX_EDGE = 1280;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Falha ao carregar a imagem.'));
    img.src = src;
  });
}

/** Reduz a imagem (data URL) para caber no limite de envio. Em caso de falha, devolve a original. */
async function shrinkImage(dataUrl: string, maxEdge: number, quality: number): Promise<string> {
  const src = dataUrl.startsWith('data:image') ? dataUrl : `data:image/jpeg;base64,${dataUrl}`;
  if (typeof document === 'undefined') return src;
  try {
    const img = await loadImage(src);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const scale = Math.min(1, maxEdge / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return src;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL('image/webp', quality);
    // Navegadores sem WebP no canvas devolvem PNG; usa JPEG para manter o tamanho baixo
    return out.startsWith('data:image/webp') ? out : canvas.toDataURL('image/jpeg', quality);
  } catch {
    return src;
  }
}

function statusOf(err: unknown): number {
  const e = err as { statusCode?: number; status?: number; response?: { status?: number } };
  return Number(e?.statusCode || e?.status || e?.response?.status || 0);
}

async function callIa<T>(body: Record<string, unknown>, onError: (message: string) => T): Promise<T> {
  try {
    return await $fetch<T>('/api/multei/ia', { method: 'POST', body });
  } catch (err) {
    return onError(statusOf(err) === 429 ? RATE_LIMIT_MSG : UNAVAILABLE_MSG);
  }
}

export async function analyzeIncidentImage(
  _client: RemoteGeminiClient | null,
  imageBase64: string,
  natureza: 'infracao_veicular' | 'urbana' = 'infracao_veicular'
): Promise<IncidentAnalysisResult> {
  const imagem = await shrinkImage(imageBase64, ANALYSIS_MAX_EDGE, 0.9);
  return callIa<IncidentAnalysisResult>({ action: 'analisar', natureza, imagem }, (message) => ({
    isAiGenerated: false,
    hasVehicle: false,
    isAppropriate: false,
    possibleCredential: false,
    isRearView: false,
    isUrbanEnvironment: false,
    hasTrafficInfractionVehicle: false,
    urbanDescription: '',
    rejectionReason: message,
    plates: [],
    faces: [],
    verification: '',
    vehiclePlate: '',
    apiError: true
  }));
}

export async function analyzeSecondTrafficPhoto(
  _client: RemoteGeminiClient | null,
  imageBase64: string
): Promise<SecondTrafficPhotoAnalysisResult> {
  const imagem = await shrinkImage(imageBase64, ANALYSIS_MAX_EDGE, 0.9);
  return callIa<SecondTrafficPhotoAnalysisResult>({ action: 'segunda-foto', imagem }, (message) => ({
    isAiGenerated: false,
    isAppropriate: false,
    possibleCredential: false,
    vehiclePlate: '',
    plates: [],
    faces: [],
    rejectionReason: message,
    apiError: true
  }));
}

export async function compareVehicleDuplicityWithGemini(
  _client: RemoteGeminiClient | null,
  existingImageBase64: string,
  newImageBase64: string
): Promise<DuplicateComparisonResult> {
  if (!existingImageBase64 || !newImageBase64) {
    return { isPossibleDuplicate: false, confidence: 'baixa', reason: 'Dados insuficientes para comparação.', apiError: true };
  }
  const [anterior, nova] = await Promise.all([
    shrinkImage(existingImageBase64, DUPLICITY_MAX_EDGE, 0.85),
    shrinkImage(newImageBase64, DUPLICITY_MAX_EDGE, 0.85)
  ]);
  return callIa<DuplicateComparisonResult>({ action: 'duplicidade', anterior, nova }, () => ({
    isPossibleDuplicate: false,
    confidence: 'baixa',
    reason: 'Não foi possível concluir a comparação por IA no momento.',
    apiError: true
  }));
}
