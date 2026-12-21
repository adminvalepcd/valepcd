import { useNuxtApp, useRuntimeConfig } from '#app';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  increment,
  query,
  where,
  orderBy,
  startAt,
  endAt,
  startAfter,
  limit,
  writeBatch,
  documentId,
  type Firestore,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type DocumentData
} from 'firebase/firestore';
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  getBlob,
  deleteObject,
  type FirebaseStorage
} from 'firebase/storage';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  browserLocalPersistence,
  inMemoryPersistence,
  setPersistence,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User
} from 'firebase/auth';
import {
  geohashForLocation,
  geohashQueryBounds,
  distanceBetween
} from 'geofire-common';
import type { ReportedIncident } from '../types';
import {
  getAddressDetailsFromCoords,
  extractCityAndStateFromText,
  normalizeState,
  isCoordinateInBrazilBounds,
  isValidBrazilUF,
  checkIfCoordsInBrazil
} from './geoService';
import { evictShareImageCache } from './imageProcessor';
import { getFirebasePublicConfig, type FirebasePublicConfig } from '../utils/firebaseRuntimeConfig';
import {
  isFirebaseMockEnabled,
  resetFirebaseMockStore,
  MOCK_BH_DEFAULT_CENTER,
  resolveMockPhotoUrl,
  mockFetchIncidentsByVisibleArea,
  mockFindRecentNearbyTrafficIncidents,
  mockFetchIncidentImageAsBase64,
  mockSaveIncidentToFirebase,
  mockReportIncidentInFirebase,
  mockSubmitUrbanResolutionToFirebase,
  mockRecalculateAndSyncMulteiStats,
  mockFetchMulteiStatsOnce,
  mockSubscribeToMulteiStatsDocument,
  mockResolveMulteiPanelUserProfile,
  mockGetPanelSessionRemainingMs,
  mockRefreshCurrentMulteiPanelProfile,
  mockSignInMulteiPanel,
  mockSignOutMulteiPanel,
  mockSubscribeToMulteiPanelAuth,
  mockFetchPanelUsersFromFirebase,
  mockCreatePanelUserInFirebase,
  mockUpdatePanelUserInFirebase,
  mockTogglePanelUserActiveInFirebase,
  mockDeletePanelUserFromFirebase,
  mockSendPanelUserPasswordReset,
  mockFetchReportedIncidentsForPanel,
  mockReviewReportedIncidentInFirebase,
  mockFetchPartnerIncidentsFromFirebase,
  mockResolveUrbanIncidentByPartnerInFirebase,
  mockFetchResolvedIncidentsForPanel,
  mockReviewResolvedIncidentInFirebase,
  mockBackfillCityKeys,
  mockSubscribePanelChanges,
  mockRequestPanelPasswordReset,
  mockUpdateIncidentAddressInFirebase,
  mockUpdateIncidentTypeInFirebase,
  mockReplaceIncidentPhotoInFirebase,
  mockFetchEstablishmentsFromFirebase,
  mockFetchActiveEstablishmentsForMatching,
  mockFetchEstablishmentByIdFromFirebase,
  mockCreateEstablishmentInFirebase,
  mockUpdateEstablishmentInFirebase,
  mockUpdateEstablishmentFloorsInFirebase,
  mockToggleEstablishmentActiveInFirebase,
  mockDeleteEstablishmentInFirebase,
  mockFetchEstablishmentIncidentsFromFirebase,
  mockRecordEstablishmentActionInFirebase,
  mockMarkIncidentOutOfEstablishmentPerimeterInFirebase,
  mockSimulateIncomingEstablishmentIncident
} from './firebaseMockService';
import {
  matchEstablishmentForIncident,
  validateEstablishmentPayload,
  validateEstablishmentActionNote,
  canEstablishmentActOnIncident,
  isValidOutOfScopeReason,
  clampEstablishmentRadius,
  normalizeEstablishmentCategory,
  sanitizeEstablishmentFloors,
  sanitizeSelectedEstablishmentFloor,
  type PartnerEstablishment,
  type SaveEstablishmentPayload,
  type EstablishmentOutOfScopeReason
} from '../utils/multeiEstablishments';

export { mockSimulateIncomingEstablishmentIncident };
export type { PartnerEstablishment, SaveEstablishmentPayload, EstablishmentOutOfScopeReason };

export { isFirebaseMockEnabled, resetFirebaseMockStore, MOCK_BH_DEFAULT_CENTER };
export { normalizeState };

export const OCORRENCIAS_COLLECTION = 'ocorrencias';
export const RESOLVIDOS_COLLECTION = 'resolvidos';
export const REPORTADAS_COLLECTION = 'reportadas';
export const ESTATISTICAS_COLLECTION = 'estatisticas';
export const ESTATISTICAS_DOC_ID = 'resumo';
export const USUARIOS_COLLECTION = 'usuarios';
export const ESTABELECIMENTOS_COLLECTION = 'estabelecimentos';

export type MulteiUserRole = 'admin' | 'parceria' | 'parceiro' | 'parceria_estabelecimento';

export interface MulteiPanelUserProfile {
  uid: string;
  email: string;
  nome?: string;
  sobrenome?: string;
  nomeCompleto?: string;
  role: MulteiUserRole;
  cidade?: string;
  estado?: string;
  estabelecimentoId?: string;
  estabelecimentoNome?: string;
  ativo?: boolean;
}

export interface MulteiPanelManagedUser {
  id: string;
  uid: string;
  role: 'admin' | 'parceria' | 'parceria_estabelecimento';
  nome: string;
  sobrenome: string;
  nomeCompleto: string;
  email: string;
  cidade: string;
  estado: string;
  estabelecimentoId?: string;
  estabelecimentoNome?: string;
  ativo: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReportHistoryEntry {
  motivo: string;
  data: string;
  apos_revisao?: boolean;
}

export type ReportReviewDecision =
  | 'procedente'
  | 'improcedente'
  | 'nao_duplicidade'
  | 'indefinido'
  | 'duplicidade';

/**
 * Campo gravado em `ocorrencias/{id}` (e espelhado em `reportadas/{id}`) quando a comunidade
 * reporta uma ocorrência publicada. A ocorrência continua ativa no mapa, mas sua foto fica oculta
 * até a moderação decidir (improcedente → limpa o flag; procedente → inativa a ocorrência).
 */
export const REPORT_REVIEW_FLAG_FIELD = 'em_revisao_denuncia' as const;
export const REPORT_REVIEW_DATE_FIELD = 'data_revisao_denuncia' as const;

export type ReportReasonCode =
  | 'rosto_placa'
  | 'sem_problema'
  | 'credencial'
  | 'endereco_incorreto'
  | 'local_errado'
  | 'duplicada'
  | 'outro';

/** Allow-list de motivos predefinidos do fluxo "Reportar ocorrência". */
export const REPORT_REASON_PRESETS: ReadonlyArray<{ code: ReportReasonCode; label: string }> = [
  { code: 'rosto_placa', label: 'Meu rosto ou uma placa aparece sem desfoque' },
  { code: 'sem_problema', label: 'Não há infração ou problema na foto' },
  { code: 'credencial', label: 'Veículo com credencial visível' },
  { code: 'endereco_incorreto', label: 'Endereço incorreto (rua, bairro ou cidade)' },
  { code: 'local_errado', label: 'Local errado no mapa (pino fora do lugar)' },
  { code: 'duplicada', label: 'Ocorrência duplicada' },
  { code: 'outro', label: 'Outro motivo' }
];

/**
 * Motivos que não dizem respeito à foto: o reporte vai para a moderação, mas a foto continua
 * visível (não entra em "Em revisão de denúncia"). A moderação corrige o endereço no painel.
 */
const ADDRESS_ONLY_REASON_CODES: ReadonlySet<ReportReasonCode> = new Set(['endereco_incorreto']);

export function isAddressOnlyReportReason(reason: unknown): boolean {
  const clean = String(reason ?? '').trim();
  return REPORT_REASON_PRESETS.some(
    (p) => ADDRESS_ONLY_REASON_CODES.has(p.code) && (clean === p.label || clean.startsWith(`${p.label}: `))
  );
}

const PRIVACY_BLUR_REASON_CODES: ReadonlySet<ReportReasonCode> = new Set(['rosto_placa']);

export function isPrivacyBlurReportReason(reason: unknown): boolean {
  const clean = String(reason ?? '').trim();
  if (!clean) return false;
  if (
    REPORT_REASON_PRESETS.some(
      (p) => PRIVACY_BLUR_REASON_CODES.has(p.code) && (clean === p.label || clean.startsWith(`${p.label}: `))
    )
  ) {
    return true;
  }
  const normalized = clean
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return (
    normalized.includes('sem desfoque') ||
    normalized.includes('desfoque') ||
    normalized.includes('placa visivel') ||
    normalized.includes('rosto visivel') ||
    normalized.includes('lgpd')
  );
}

export const REPORT_DETAILS_MAX_LENGTH = 500;
export const REPORT_OTHER_DETAILS_MIN_LENGTH = 10;
const REPORT_REASON_MAX_LENGTH = 600;

function sanitizeReportText(raw: unknown, maxLength: number): string {
  return String(raw ?? '')
    // Remove caracteres de controle (exceto quebra de linha) e normaliza espaços
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

/**
 * Compõe e valida o texto do motivo enviado ao backend a partir do código predefinido
 * (allow-list) e dos detalhes opcionais (obrigatórios apenas para "Outro motivo").
 * Lança erro com `code = 'INVALID_REPORT_REASON'` quando inválido.
 */
export function buildReportReason(code: unknown, details?: unknown): string {
  const preset = REPORT_REASON_PRESETS.find((p) => p.code === code);
  const cleanDetails = sanitizeReportText(details, REPORT_DETAILS_MAX_LENGTH);
  if (!preset) {
    const err = new Error('Selecione um motivo válido.') as Error & { code?: string };
    err.code = 'INVALID_REPORT_REASON';
    throw err;
  }
  if (preset.code === 'outro' && cleanDetails.length < REPORT_OTHER_DETAILS_MIN_LENGTH) {
    const err = new Error('Descreva o motivo com pelo menos 10 caracteres.') as Error & { code?: string };
    err.code = 'INVALID_REPORT_REASON';
    throw err;
  }
  return cleanDetails ? `${preset.label}: ${cleanDetails}` : preset.label;
}

/**
 * Valida um motivo já composto: precisa começar por um dos rótulos da allow-list
 * e respeitar o tamanho máximo. Retorna o texto saneado ou string vazia se inválido.
 */
export function validateReportReason(raw: unknown): string {
  const clean = sanitizeReportText(raw, REPORT_REASON_MAX_LENGTH);
  if (!clean) return '';
  const preset = REPORT_REASON_PRESETS.find(
    (p) => clean === p.label || clean.startsWith(`${p.label}: `)
  );
  if (!preset) return '';
  if (preset.code === 'outro') {
    const details = clean.slice(preset.label.length + 2).trim();
    if (details.length < REPORT_OTHER_DETAILS_MIN_LENGTH) return '';
  }
  return clean;
}

/** Indica se um documento/objeto de ocorrência está "Em revisão de denúncia". */
export function isIncidentUnderReportReview(data?: Record<string, any> | null): boolean {
  if (!data) return false;
  const raw = data[REPORT_REVIEW_FLAG_FIELD];
  return raw === true || String(raw).toLowerCase() === 'true';
}

/**
 * Remove as URLs de foto de uma ocorrência em revisão de denúncia antes de entregá-la
 * à UI pública / caches locais.
 */
export function stripPhotosFromFlaggedIncident<T extends Record<string, any>>(inc: T): T {
  return {
    ...inc,
    fotoUrl: '',
    fotoUrl2: '',
    fotosUrls: [],
    maskedImageUrl: ''
  };
}

const REPORT_RATE_LIMIT_STORAGE_KEY = 'multei_report_log_v1';
const REPORT_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutos
const REPORT_RATE_LIMIT_MAX = 5; // até 5 reports por janela
const REPORT_SAME_ID_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 1 report por ocorrência a cada 24 h

/**
 * Limite simples por navegador para reduzir abuso do fluxo de report (que agora oculta a foto
 * sem exigir anúncio recompensado).
 * TODO(security): este limite é apenas client-side e pode ser contornado; aplicar também regras
 * do Firestore (Security Rules) / backend para limitar escrita em `em_revisao_denuncia`.
 */
function readReportRateLimitLog(now: number): Array<{ id: string; at: number }> {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(REPORT_RATE_LIMIT_STORAGE_KEY) || '[]');
    if (Array.isArray(parsed)) {
      return parsed
        .filter((e) => e && typeof e.id === 'string' && typeof e.at === 'number')
        .filter((e) => now - e.at < REPORT_SAME_ID_COOLDOWN_MS);
    }
  } catch {}
  return [];
}

function assertReportAllowedByRateLimit(id: string): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  const log = readReportRateLimitLog(now);

  if (log.some((e) => e.id === id)) {
    const err = new Error('Você já reportou esta ocorrência recentemente.') as Error & { code?: string };
    err.code = 'ALREADY_REPORTED';
    throw err;
  }
  const recent = log.filter((e) => now - e.at < REPORT_RATE_LIMIT_WINDOW_MS);
  if (recent.length >= REPORT_RATE_LIMIT_MAX) {
    const err = new Error('Muitos reportes em pouco tempo. Tente novamente mais tarde.') as Error & { code?: string };
    err.code = 'REPORT_RATE_LIMITED';
    throw err;
  }
}

function registerReportForRateLimit(id: string): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  const log = readReportRateLimitLog(now);
  log.push({ id, at: now });
  try {
    localStorage.setItem(REPORT_RATE_LIMIT_STORAGE_KEY, JSON.stringify(log.slice(-50)));
  } catch {}
}

export interface ReportedIncidentPanelItem {
  id: string;
  ocorrenciaId: string;
  data: string;
  data_report: string;
  ultima_data_report: string;
  latitude: number;
  longitude: number;
  geohash: string;
  fotoUrl: string;
  fotoUrl2?: string;
  fotosUrls?: string[];
  natureza: string;
  descricao: string;
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;
  endereco_corrigido_em?: string;
  classificacao: string;
  verificacao: string;
  ativo: boolean;
  motivo_denuncia: string;
  motivo_report: string;
  /** `true` enquanto a ocorrência está no mapa com a foto oculta aguardando moderação. */
  em_revisao_denuncia?: boolean;
  data_revisao_denuncia?: string;
  total_reports: number;
  outras_revisoes_solicitadas: boolean;
  historico_reports: ReportHistoryEntry[];
  revisada: boolean;
  resultado_revisao?: ReportReviewDecision | '';
  data_revisao?: string;
  revisado_por?: string;
  observacao_admin?: string;
  legacyDocIds?: string[];
  possivel_duplicidade?: boolean;
  origem_duplicidade?: boolean;
  duplicidade_de_id?: string;
  rotulo_duplicidade?: string;
  duplicidade_original_fotoUrl?: string;
  duplicidade_original_fotoUrl2?: string;
}

export type MulteiLiveCategory =
  | 'infracoesTransito'
  | 'mobilidadeUrbana'
  | 'resolvidos'
  | 'reportadas'
  | 'denunciasPainel';

export interface MulteiLiveEventMeta {
  cidade?: string;
  estado?: string;
  bairro?: string;
  rua?: string;
  natureza?: string;
  ocorrenciaId?: string;
  estabelecimentoId?: string;
  piso?: string;
  action?: 'nova_ocorrencia' | 'novo_report' | 'nova_resolucao' | 'revisao' | 'atuacao_estabelecimento';
}

export interface MulteiLiveDeltaEvent extends MulteiLiveEventMeta {
  id: number;
  category: MulteiLiveCategory;
  delta: 1 | -1;
  timestamp: number;
}

export interface MulteiStats {
  totalGeral: number;
  infracoesTransito: number;
  mobilidadeUrbana: number;
  resolvidos: number;
  instalacoesApp?: number;
  instalacoesAndroid?: number;
  instalacoesIos?: number;
  instalacoesDesktop?: number;
  updatedAt?: string;
}

export interface SaveUrbanResolutionPayload {
  ocorrenciaId: string;
  foto: string;
  descricao: string;
  incident?: Partial<ReportedIncident>;
}

export interface MapVisibleBounds {
  north: number;
  south: number;
  east: number;
  west: number;
  center?: {
    latitude: number;
    longitude: number;
  } | null;
}

export interface SaveFirebaseIncidentPayload {
  data?: string;
  latitude: number;
  longitude: number;
  foto: string;
  foto2?: string;
  ativo?: boolean;
  motivo_denuncia?: string;
  possivel_credencial?: boolean;
  cidade?: string;
  estado?: string;
  rua?: string;
  bairro?: string;
  classificacao?: 'A' | 'B' | 'C' | string;
  verificacao?: 'exclusiva' | 'transferencia' | 'pedestre' | 'rampa' | '' | string;
  natureza?: string;
  descricao?: string;
  possivel_duplicidade?: boolean;
  duplicidade_de_id?: string;
  rotulo_duplicidade?: string;
  motivo_duplicidade?: string;
  /** Piso/setor escolhido pelo cidadão ao confirmar que está no estabelecimento parceiro. */
  estabelecimento_piso?: string;
  /** Quando o cidadão responde "Não" em "Você está em [Estabelecimento]?", evita notificar o local. */
  estabelecimento_recusado_id?: string;
}

export function normalizeVerificacao(
  raw?: unknown
): 'exclusiva' | 'transferencia' | 'pedestre' | 'rampa' | '' {
  if (!raw) return '';
  const v = String(raw).trim().toLowerCase();
  if (!v) return '';
  if (v.includes('transfer') || v.includes('zebrad')) {
    return 'transferencia';
  }
  if (v.includes('rampa') || v.includes('rebaix')) {
    return 'rampa';
  }
  if (v.includes('exclusiv') || v.includes('vaga') || v.includes('acess') || v.includes('cadeira')) {
    return 'exclusiva';
  }
  if (v.includes('pedestr') || v.includes('faixa')) {
    return 'pedestre';
  }
  return '';
}

/**
 * Chave normalizada de cidade gravada em `cidade_key`: minúsculas, sem acentos e com espaços colapsados.
 * Ex.: "  São   Paulo " → "sao paulo".
 */
export function normalizeCityKey(raw?: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Chave normalizada de estado gravada em `estado_key`: sigla da UF em MAIÚSCULAS (ex.: "MG").
 * Aceita sigla ou nome por extenso (com ou sem acento). Retorna '' quando não for uma UF válida.
 */
export function normalizeStateKey(raw?: unknown): string {
  if (raw === null || raw === undefined) return '';
  const trimmed = String(raw).replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  const direct = normalizeState(trimmed).trim().toUpperCase();
  if (isValidBrazilUF(direct)) return direct;
  const deaccented = trimmed.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const viaDeaccented = normalizeState(deaccented).trim().toUpperCase();
  if (isValidBrazilUF(viaDeaccented)) return viaDeaccented;
  return '';
}

/** Monta o par `{ cidade_key, estado_key }` gravado nos documentos de `ocorrencias`, `resolvidos` e `reportadas`. */
export function buildCityStateKeys(
  cidade?: unknown,
  estado?: unknown
): { cidade_key: string; estado_key: string } {
  return {
    cidade_key: normalizeCityKey(cidade),
    estado_key: normalizeStateKey(estado)
  };
}

let cachedFirebaseServices: { db: Firestore; storage: FirebaseStorage; auth: Auth } | null = null;

function resolveFirebasePublicConfig(): FirebasePublicConfig | null {
  const cached = getFirebasePublicConfig();
  if (cached?.apiKey || cached?.projectId) return cached;
  try {
    const config = useRuntimeConfig();
    if (config?.public) {
      return {
        apiKey: String(config.public.firebaseApiKey || ''),
        authDomain: String(config.public.firebaseAuthDomain || ''),
        projectId: String(config.public.firebaseProjectId || ''),
        storageBucket: String(config.public.firebaseStorageBucket || ''),
        messagingSenderId: String(config.public.firebaseMessagingSenderId || ''),
        appId: String(config.public.firebaseAppId || ''),
        useFirebaseMock: String(config.public.useFirebaseMock || '')
      };
    }
  } catch {
    // Chamada fora do contexto síncrono do Nuxt
  }
  return cached;
}

/**
 * Inicializa sob demanda (lazy) e retorna as instâncias singleton do Firestore, Storage e Auth.
 * Assim o SDK do Firebase só é baixado e inicializado nas rotas/ações que realmente o utilizam.
 */
function getFirebaseServices(): { db: Firestore; storage: FirebaseStorage; auth: Auth } {
  if (cachedFirebaseServices) {
    return cachedFirebaseServices;
  }

  try {
    const nuxtApp = useNuxtApp();
    if (nuxtApp?.$db && nuxtApp?.$storage) {
      const app = getApps().length > 0 ? getApp() : undefined;
      cachedFirebaseServices = {
        db: nuxtApp.$db as Firestore,
        storage: nuxtApp.$storage as FirebaseStorage,
        auth: (nuxtApp.$auth as Auth) || (app ? getAuth(app) : ({} as Auth))
      };
      return cachedFirebaseServices;
    }
  } catch {
    // Caso chamado fora do contexto síncrono do Nuxt composable, inicializa diretamente
  }

  const isExistingApp = getApps().length > 0;
  let app;
  if (isExistingApp) {
    app = getApp();
  } else {
    const cfg = resolveFirebasePublicConfig();
    if (!cfg || (!cfg.apiKey && !cfg.projectId)) {
      throw new Error('Firebase não está configurado.');
    }
    app = initializeApp({
      apiKey: cfg.apiKey,
      authDomain: cfg.authDomain,
      projectId: cfg.projectId,
      storageBucket: cfg.storageBucket,
      messagingSenderId: cfg.messagingSenderId,
      appId: cfg.appId
    });
  }

  let db: Firestore;
  if (!isExistingApp) {
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });
    } catch {
      db = getFirestore(app);
    }
  } else {
    db = getFirestore(app);
  }

  cachedFirebaseServices = {
    db,
    storage: getStorage(app),
    auth: getAuth(app)
  };
  return cachedFirebaseServices;
}

/**
 * Converte uma string Data URL / Base64 para Uint8Array binário para upload no Firebase Storage.
 */
function base64ToUint8Array(base64Str: string): { bytes: Uint8Array; contentType: string } {
  const trimmed = (base64Str || '').trim();
  let contentType = 'image/webp';
  let rawBase64 = trimmed;

  const match = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
  if (match) {
    contentType = match[1].toLowerCase();
    rawBase64 = match[2];
  } else if (trimmed.includes(',')) {
    rawBase64 = trimmed.split(',').pop() || '';
  }

  const binaryString = atob(rawBase64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  return { bytes, contentType };
}

/**
 * Converte um documento bruto da coleção `ocorrencias` em `ReportedIncident`.
 */
function mapDocToIncident(docId: string, data: Record<string, any>): ReportedIncident | null {
  const lat = Number(data.latitude ?? data.lat);
  const lng = Number(data.longitude ?? data.lng ?? data.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const isAtivo =
    data.ativo !== undefined && data.ativo !== ''
      ? data.ativo === true || String(data.ativo).toLowerCase() === 'true'
      : true;

  if (!isAtivo) return null;

  // Ocorrências reportadas permanecem no mapa, mas sem expor as URLs de foto até a moderação
  const isUnderReportReview = isIncidentUnderReportReview(data);

  const ruaVal = data.rua ? String(data.rua).trim() : '';
  const bairroVal = data.bairro ? String(data.bairro).trim() : '';
  const cidadeVal = data.cidade ? String(data.cidade).trim() : '';
  const estadoVal = data.estado ? String(data.estado).trim() : '';
  const classificacaoVal = data.classificacao ? String(data.classificacao).trim().toUpperCase() : '';
  const verificacaoVal = normalizeVerificacao(data.verificacao ?? data.verification);
  const descricaoVal = data.descricao ? String(data.descricao).trim() : '';
  const fotoUrl = data.fotoUrl || data.foto || data.image || '';
  const fotoUrl2 = data.fotoUrl2
    ? String(data.fotoUrl2).trim()
    : Array.isArray(data.fotosUrls) && data.fotosUrls.length > 1
      ? String(data.fotosUrls[1] || '').trim()
      : '';
  const fotosUrls = Array.isArray(data.fotosUrls) && data.fotosUrls.length > 0
    ? data.fotosUrls.map((u: unknown) => String(u || '').trim()).filter(Boolean)
    : [fotoUrl, fotoUrl2].filter(Boolean);
  const descParts = [ruaVal, bairroVal, cidadeVal, estadoVal].filter(Boolean);

  const fotoResolucaoVal = String(
    data.foto_resolucao || data.fotoResolucaoUrl || data.foto_resolvido || ''
  ).trim();
  const isResolvido = Boolean(
    data.resolvido === true ||
      String(data.resolvido).toLowerCase() === 'true' ||
      String(data.status_resolucao || '').toLowerCase() === 'resolvido' ||
      (fotoResolucaoVal && String(data.status_resolucao || '').toLowerCase() !== 'em_validacao')
  );

  const isPossivelDuplicidade = Boolean(
    data.possivel_duplicidade === true ||
      String(data.possivel_duplicidade).toLowerCase() === 'true' ||
      String(data.rotulo_duplicidade || '').toLowerCase().includes('duplicidade')
  );
  const duplicidadeDeId = data.duplicidade_de_id ? String(data.duplicidade_de_id).trim() : '';
  const rotuloDuplicidade = isPossivelDuplicidade
    ? String(data.rotulo_duplicidade || 'Possível duplicidade').trim()
    : '';

  return {
    id: String(docId || data.id),
    timestamp: data.data || data.timestamp || new Date().toISOString(),
    latitude: lat,
    longitude: lng,
    geohash: data.geohash ? String(data.geohash) : geohashForLocation([lat, lng]),
    natureza: data.natureza ? String(data.natureza) : 'infracao_veicular',
    descricao: descricaoVal,
    rua: ruaVal,
    bairro: bairroVal,
    cidade: cidadeVal,
    estado: estadoVal,
    endereco_corrigido_em: data.endereco_corrigido_em ? String(data.endereco_corrigido_em).trim() : '',
    cidade_key: data.cidade_key ? String(data.cidade_key) : normalizeCityKey(cidadeVal),
    estado_key: data.estado_key ? String(data.estado_key) : normalizeStateKey(estadoVal),
    classificacao: classificacaoVal,
    verificacao: verificacaoVal,
    fotoUrl: isUnderReportReview ? '' : fotoUrl,
    fotoUrl2: isUnderReportReview ? '' : fotoUrl2,
    fotosUrls: isUnderReportReview ? [] : fotosUrls,
    maskedImageUrl: isUnderReportReview ? '' : fotoUrl,
    description: descParts.length > 0 ? descParts.join(' - ') : (data.description || 'Infração registrada'),
    ativo: true,
    em_revisao_denuncia: isUnderReportReview,
    data_revisao_denuncia:
      isUnderReportReview && data.data_revisao_denuncia ? String(data.data_revisao_denuncia) : '',
    motivo_denuncia: data.motivo_denuncia ? String(data.motivo_denuncia) : '',
    resolvido_em_validacao: isResolvido
      ? false
      : Boolean(
          data.resolvido_em_validacao === true ||
            String(data.resolvido_em_validacao).toLowerCase() === 'true' ||
            data.status_resolucao === 'em_validacao'
        ),
    status_resolucao: isResolvido
      ? 'resolvido'
      : data.status_resolucao
        ? String(data.status_resolucao)
        : data.resolvido_em_validacao
          ? 'em_validacao'
          : '',
    resolvido: isResolvido,
    foto_resolucao: fotoResolucaoVal,
    descricao_resolucao: data.descricao_resolucao ? String(data.descricao_resolucao).trim() : '',
    data_resolucao: data.data_resolucao ? String(data.data_resolucao).trim() : '',
    resolvido_por: data.resolvido_por ? String(data.resolvido_por).trim() : '',
    possivel_duplicidade: isPossivelDuplicidade,
    duplicidade_de_id: duplicidadeDeId,
    rotulo_duplicidade: rotuloDuplicidade,
    estabelecimento_id: data.estabelecimento_id ? String(data.estabelecimento_id).trim() : '',
    estabelecimento_status: data.estabelecimento_status ? String(data.estabelecimento_status).trim() : '',
    estabelecimento_notificada_em: data.estabelecimento_notificada_em
      ? String(data.estabelecimento_notificada_em).trim()
      : '',
    estabelecimento_atuou_em: data.estabelecimento_atuou_em
      ? String(data.estabelecimento_atuou_em).trim()
      : '',
    estabelecimento_nota: data.estabelecimento_nota ? String(data.estabelecimento_nota).trim() : '',
    estabelecimento_foto_url: data.estabelecimento_foto_url
      ? String(data.estabelecimento_foto_url).trim()
      : '',
    estabelecimento_fora_motivo: data.estabelecimento_fora_motivo
      ? String(data.estabelecimento_fora_motivo).trim()
      : '',
    estabelecimento_fora_em: data.estabelecimento_fora_em
      ? String(data.estabelecimento_fora_em).trim()
      : '',
    estabelecimento_match_distancia_m:
      typeof data.estabelecimento_match_distancia_m === 'number'
        ? data.estabelecimento_match_distancia_m
        : undefined,
    estabelecimento_piso: data.estabelecimento_piso ? String(data.estabelecimento_piso).trim() : ''
  };
}

// v3: objetos passaram a incluir metadados de parceria de estabelecimento (selos genéricos)
const REGION_CACHE_STORAGE_KEY = 'multei_region_cache_v3';
const LEGACY_REGION_CACHE_STORAGE_KEYS = ['multei_region_cache_v1', 'multei_region_cache_v2'];
const STATS_CACHE_STORAGE_KEY = 'multei_stats_cache_v1';
const REGION_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos de cache por região
const STATS_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos de cache para fallback de estatísticas
const MAX_CACHED_REGIONS = 8;

interface CachedRegionEntry {
  centerLat: number;
  centerLng: number;
  radiusMeters: number;
  fetchedAt: number;
  incidents: ReportedIncident[];
}

let inMemoryRegionCache: CachedRegionEntry[] | null = null;
const inFlightRegionPromises = new Map<string, Promise<ReportedIncident[]>>();

function loadRegionCacheEntries(): CachedRegionEntry[] {
  if (inMemoryRegionCache) {
    return inMemoryRegionCache;
  }
  if (typeof window === 'undefined') return [];
  try {
    for (const legacyKey of LEGACY_REGION_CACHE_STORAGE_KEYS) {
      localStorage.removeItem(legacyKey);
    }
  } catch {}
  try {
    const raw = localStorage.getItem(REGION_CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        inMemoryRegionCache = parsed;
        return parsed;
      }
    }
  } catch {}
  inMemoryRegionCache = [];
  return [];
}

function saveRegionCacheEntries(entries: CachedRegionEntry[]) {
  inMemoryRegionCache = entries;
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(REGION_CACHE_STORAGE_KEY, JSON.stringify(entries));
  } catch {}
}

function findValidCachedRegion(
  centerLat: number,
  centerLng: number,
  radiusMeters: number
): ReportedIncident[] | null {
  const now = Date.now();
  const entries = loadRegionCacheEntries();
  const validEntries = entries.filter(
    (entry) =>
      entry &&
      typeof entry.fetchedAt === 'number' &&
      now - entry.fetchedAt < REGION_CACHE_TTL_MS &&
      Array.isArray(entry.incidents)
  );

  if (validEntries.length !== entries.length) {
    saveRegionCacheEntries(validEntries);
  }

  for (const entry of validEntries) {
    const distKm = distanceBetween([entry.centerLat, entry.centerLng], [centerLat, centerLng]);
    const distMeters = distKm * 1000;
    // Se o centro solicitado está a até 1.5 km do centro já carregado (ou totalmente coberto pelo raio em cache)
    const isCovered =
      (distMeters <= 1500 && radiusMeters <= entry.radiusMeters + 500) ||
      distMeters + radiusMeters <= entry.radiusMeters + 300;

    if (isCovered) {
      return entry.incidents;
    }
  }

  return null;
}

function storeRegionInCache(
  centerLat: number,
  centerLng: number,
  radiusMeters: number,
  incidents: ReportedIncident[]
) {
  const now = Date.now();
  const entries = loadRegionCacheEntries().filter((entry) => {
    if (!entry || now - entry.fetchedAt >= REGION_CACHE_TTL_MS) return false;
    const distKm = distanceBetween([entry.centerLat, entry.centerLng], [centerLat, centerLng]);
    // Substitui entradas muito próximas (< 1.5 km) pela mais recente
    return distKm * 1000 > 1500;
  });

  entries.unshift({
    centerLat,
    centerLng,
    radiusMeters,
    fetchedAt: now,
    incidents
  });

  saveRegionCacheEntries(entries.slice(0, MAX_CACHED_REGIONS));
}

/**
 * Busca ocorrências no Firestore em um raio de 5 km (padrão) ao redor do centro carregado
 * usando `geohashQueryBounds` (geofire-common) e cache regional inteligente (TTL de 15 min),
 * evitando chamadas repetidas ao recarregar a página na mesma região.
 */
export async function fetchIncidentsByVisibleArea(options: {
  bounds?: MapVisibleBounds | null;
  center?: { latitude: number; longitude: number } | null;
  radiusKm?: number;
  forceRefresh?: boolean;
}): Promise<ReportedIncident[]> {
  if (isFirebaseMockEnabled()) {
    return mockFetchIncidentsByVisibleArea(options);
  }
  try {
    let centerLat: number;
    let centerLng: number;
    let radiusMeters: number;
    const bounds = options.bounds;
    const defaultRadiusMeters = (options.radiusKm ?? 5) * 1000;

    if (
      options.center &&
      Number.isFinite(options.center.latitude) &&
      Number.isFinite(options.center.longitude)
    ) {
      centerLat = options.center.latitude;
      centerLng = options.center.longitude;
      if (
        bounds &&
        Number.isFinite(bounds.north) &&
        Number.isFinite(bounds.south) &&
        Number.isFinite(bounds.east) &&
        Number.isFinite(bounds.west)
      ) {
        const cornerDistanceKm = distanceBetween([centerLat, centerLng], [bounds.north, bounds.east]);
        // Garante no mínimo 5 km de raio carregado ao redor da tela (ou mais se o zoom estiver aberto)
        radiusMeters = Math.min(Math.max(cornerDistanceKm * 1000 + defaultRadiusMeters, defaultRadiusMeters), 80000);
      } else {
        radiusMeters = defaultRadiusMeters;
      }
    } else if (
      bounds &&
      Number.isFinite(bounds.north) &&
      Number.isFinite(bounds.south) &&
      Number.isFinite(bounds.east) &&
      Number.isFinite(bounds.west)
    ) {
      centerLat = bounds.center?.latitude ?? (bounds.north + bounds.south) / 2;
      centerLng = bounds.center?.longitude ?? (bounds.east + bounds.west) / 2;
      const cornerDistanceKm = distanceBetween([centerLat, centerLng], [bounds.north, bounds.east]);
      radiusMeters = Math.min(Math.max(cornerDistanceKm * 1000 + defaultRadiusMeters, defaultRadiusMeters), 80000);
    } else {
      const cachedFallback = loadIncidentsFromLocalCache();
      if (!options.forceRefresh && cachedFallback.length > 0) {
        return cachedFallback;
      }
      const { db } = getFirebaseServices();
      const colRef = collection(db, OCORRENCIAS_COLLECTION);
      const snap = await getDocs(colRef);
      const all: ReportedIncident[] = [];
      snap.forEach((docSnap) => {
        const mapped = mapDocToIncident(docSnap.id, docSnap.data());
        if (mapped) all.push(mapped);
      });
      return all;
    }

    // 1. Verifica se a região já está em cache válido (0 leituras no Firestore)
    if (!options.forceRefresh) {
      const cachedRegion = findValidCachedRegion(centerLat, centerLng, radiusMeters);
      if (cachedRegion) {
        return cachedRegion;
      }
    }

    // 2. Deduplica chamadas simultâneas para a mesma região arredondada (~1 km)
    const inflightKey = `${centerLat.toFixed(2)}_${centerLng.toFixed(2)}_${Math.round(radiusMeters / 1000)}`;
    if (!options.forceRefresh && inFlightRegionPromises.has(inflightKey)) {
      return await inFlightRegionPromises.get(inflightKey)!;
    }

    const fetchPromise = (async () => {
      const { db } = getFirebaseServices();
      const colRef = collection(db, OCORRENCIAS_COLLECTION);
      const queryBounds = geohashQueryBounds([centerLat, centerLng], radiusMeters);
      const snapshots = await Promise.all(
        queryBounds.map(([startHash, endHash]) => {
          const q = query(colRef, orderBy('geohash'), startAt(startHash), endAt(endHash));
          return getDocs(q);
        })
      );

      const seenIds = new Set<string>();
      const results: ReportedIncident[] = [];

      for (const snap of snapshots) {
        snap.forEach((docSnap) => {
          if (seenIds.has(docSnap.id)) return;
          seenIds.add(docSnap.id);

          const incident = mapDocToIncident(docSnap.id, docSnap.data());
          if (!incident) return;

          // Filtra pelo raio carregado (5 km ao redor da visualização) para manter todos os pinos da vizinhança em memória
          const distKm = distanceBetween(
            [centerLat, centerLng],
            [incident.latitude, incident.longitude]
          );
          if (distKm * 1000 > radiusMeters) return;

          results.push(incident);
        });
      }

      results.sort((a, b) => {
        const timeA = new Date(a.timestamp).getTime() || 0;
        const timeB = new Date(b.timestamp).getTime() || 0;
        return timeB - timeA;
      });

      storeRegionInCache(centerLat, centerLng, radiusMeters, results);

      if (typeof window !== 'undefined' && results.length > 0) {
        try {
          localStorage.setItem('multei_cached_incidents', JSON.stringify(results));
        } catch {}
      }

      return results;
    })();

    inFlightRegionPromises.set(inflightKey, fetchPromise);
    try {
      return await fetchPromise;
    } finally {
      inFlightRegionPromises.delete(inflightKey);
    }
  } catch (err) {
    console.warn('[firebaseService] Erro ao buscar ocorrências no Firestore, usando cache local:', err);
    return loadIncidentsFromLocalCache();
  }
}

const recentIncidentBase64Memory = new Map<string, string>();

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Falha ao converter Blob em Data URL.'));
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(blob);
  });
}

/**
 * Busca ocorrências de trânsito ativas registradas nos últimos `windowMs` (padrão: 2 minutos)
 * dentro de um raio físico de `radiusMeters` (padrão: 10 metros) para verificação anti-duplicidade.
 */
export async function findRecentNearbyTrafficIncidents(
  latitude: number,
  longitude: number,
  windowMs = 2 * 60 * 1000,
  radiusMeters = 10
): Promise<ReportedIncident[]> {
  if (isFirebaseMockEnabled()) {
    return mockFindRecentNearbyTrafficIncidents(latitude, longitude, windowMs, radiusMeters);
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return [];
  }

  const now = Date.now();
  const candidatesById = new Map<string, ReportedIncident>();

  const checkAndAddCandidate = (inc: ReportedIncident | null | undefined) => {
    if (!inc || !inc.id) return;
    if (inc.ativo === false) return;
    const nat = String(inc.natureza || 'infracao_veicular').trim().toLowerCase();
    if (nat === 'urbana') return;

    const incTime = new Date(inc.timestamp).getTime();
    if (!Number.isFinite(incTime)) return;
    const ageMs = now - incTime;
    // Aceita registros feitos nos últimos 2 minutos (com tolerância de 60s para pequenas diferenças de relógio)
    if (ageMs < -60_000 || ageMs > windowMs) return;

    const distKm = distanceBetween([latitude, longitude], [inc.latitude, inc.longitude]);
    const distMeters = distKm * 1000;
    if (distMeters <= radiusMeters) {
      candidatesById.set(inc.id, inc);
    }
  };

  // 1. Verifica primeiramente no cache local (caso o registro anterior tenha acabado de ser enviado)
  try {
    const localList = loadIncidentsFromLocalCache();
    for (const item of localList) {
      checkAndAddCandidate(item);
    }
  } catch {}

  // 2. Consulta diretamente no Firestore em um raio curto usando geohashQueryBounds
  try {
    const { db } = getFirebaseServices();
    const colRef = collection(db, OCORRENCIAS_COLLECTION);
    // Usa no mínimo 35m nos bounds de geohash para não perder bordas de células vizinhas e filtra exatamente <= 10m em seguida
    const queryBounds = geohashQueryBounds([latitude, longitude], Math.max(radiusMeters, 35));
    const snapshots = await Promise.all(
      queryBounds.map(([startHash, endHash]) => {
        const q = query(colRef, orderBy('geohash'), startAt(startHash), endAt(endHash));
        return getDocsFromServer(q).catch(() => getDocs(q));
      })
    );

    for (const snap of snapshots) {
      snap.forEach((docSnap) => {
        const mapped = mapDocToIncident(docSnap.id, docSnap.data() || {});
        checkAndAddCandidate(mapped);
      });
    }
  } catch (err) {
    console.warn('[firebaseService] Aviso ao buscar ocorrências recentes em 10m:', err);
  }

  const results = Array.from(candidatesById.values());
  // Ordena da mais antiga (original/primária) para a mais recente
  results.sort((a, b) => {
    const timeA = new Date(a.timestamp).getTime() || 0;
    const timeB = new Date(b.timestamp).getTime() || 0;
    return timeA - timeB;
  });

  return results;
}

/**
 * Obtém a imagem de uma ocorrência existente em formato Base64 Data URL para comparação no Gemini.
 */
export async function fetchIncidentImageAsBase64(
  incident: Partial<ReportedIncident>
): Promise<string | null> {
  if (isFirebaseMockEnabled()) {
    return mockFetchIncidentImageAsBase64(incident);
  }
  if (!incident) return null;

  const id = (incident.id || '').trim();
  const rawUrl = (incident.fotoUrl || incident.maskedImageUrl || '').trim();

  if (rawUrl.startsWith('data:image/')) {
    return rawUrl;
  }

  if (id && recentIncidentBase64Memory.has(id)) {
    return recentIncidentBase64Memory.get(id)!;
  }
  if (rawUrl && recentIncidentBase64Memory.has(rawUrl)) {
    return recentIncidentBase64Memory.get(rawUrl)!;
  }

  // 1. Tenta obter do CacheStorage do navegador se já estiver em cache
  if (typeof window !== 'undefined' && rawUrl && 'caches' in window) {
    try {
      const cache = await window.caches.open(IMAGE_CACHE_NAME);
      const cachedResp = await cache.match(rawUrl, { ignoreVary: true });
      if (cachedResp && cachedResp.ok && cachedResp.type !== 'opaque') {
        const blob = await cachedResp.blob();
        if (blob.size > 0) {
          const base64 = await blobToDataUrl(blob);
          if (id) recentIncidentBase64Memory.set(id, base64);
          return base64;
        }
      }
    } catch {}
  }

  // 2. Tenta buscar via SDK oficial do Firebase Storage (`ocorrencias/{id}.webp`)
  if (id) {
    try {
      const { storage } = getFirebaseServices();
      const fileRef = storageRef(storage, `ocorrencias/${id}.webp`);
      const blob = await getBlob(fileRef);
      if (blob && blob.size > 0) {
        const base64 = await blobToDataUrl(blob);
        recentIncidentBase64Memory.set(id, base64);
        return base64;
      }
    } catch {}
  }

  // 3. Fallback: tenta buscar via fetch direto da URL pública do Storage
  if (rawUrl) {
    try {
      const resp = await fetch(rawUrl, { mode: 'cors', credentials: 'omit', cache: 'force-cache' });
      if (resp.ok) {
        const blob = await resp.blob();
        if (blob.size > 0) {
          const base64 = await blobToDataUrl(blob);
          if (id) recentIncidentBase64Memory.set(id, base64);
          recentIncidentBase64Memory.set(rawUrl, base64);
          return base64;
        }
      }
    } catch {}
  }

  return null;
}

/**
 * Salva uma nova ocorrência no Firebase:
 * 1. Gera um ID único do Firestore para a coleção `ocorrencias`
 * 2. Faz upload da foto anonimizada para `/ocorrencias/{id}.webp` no Firebase Storage
 * 3. Obtém a `downloadURL`
 * 4. Grava o documento em `ocorrencias/{id}` com `geohash`, `natureza` e metadados de duplicidade (se houver)
 * 5. Atualiza o documento agregador `estatisticas/resumo` (apenas se não for possível duplicidade)
 */
export async function saveIncidentToFirebase(
  incident: SaveFirebaseIncidentPayload
): Promise<{
  success: boolean;
  id: string;
  fotoUrl: string;
  fotoUrl2?: string;
  fotosUrls?: string[];
  geohash: string;
  ativo?: boolean;
  motivo_denuncia?: string;
  possivel_credencial?: boolean;
  descricao?: string;
  rua?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  classificacao?: string;
  verificacao?: string;
  possivel_duplicidade?: boolean;
  duplicidade_de_id?: string;
  rotulo_duplicidade?: string;
  estabelecimento_id?: string;
  estabelecimento_status?: string;
  estabelecimento_notificada_em?: string;
  estabelecimento_match_distancia_m?: number;
  estabelecimento_piso?: string;
}> {
  if (isFirebaseMockEnabled()) {
    return mockSaveIncidentToFirebase(incident);
  }
  const latNum = Number(incident.latitude);
  const lngNum = Number(incident.longitude);
  if (!isCoordinateInBrazilBounds(latNum, lngNum)) {
    throw new Error('Ocorrências no Multei só podem ser incluídas no Brasil.');
  }

  let resolvedRua = (incident.rua || '').trim();
  let resolvedBairro = (incident.bairro || '').trim();
  let resolvedCidade = (incident.cidade || '').trim();
  let resolvedEstado = normalizeState((incident.estado || '').trim());
  const resolvedClassificacao = ((incident.classificacao || 'C').trim().toUpperCase()) as 'A' | 'B' | 'C';
  const resolvedVerificacao = normalizeVerificacao(incident.verificacao);

  const hasStreetNum = (s: string) => /,\s*\d+/.test(s);

  if (
    (!resolvedCidade || !resolvedEstado) &&
    Number.isFinite(incident.latitude) &&
    Number.isFinite(incident.longitude)
  ) {
    try {
      const geoDetails = await getAddressDetailsFromCoords(incident.latitude, incident.longitude);
      if (geoDetails.isBrazil === false) {
        throw new Error('Ocorrências no Multei só podem ser incluídas no Brasil.');
      }
      if ((!resolvedRua || (!hasStreetNum(resolvedRua) && hasStreetNum(geoDetails.rua || ''))) && geoDetails.rua) {
        resolvedRua = geoDetails.rua.trim();
      }
      if (!resolvedBairro && geoDetails.bairro) resolvedBairro = geoDetails.bairro.trim();
      if (!resolvedCidade && geoDetails.cidade) resolvedCidade = geoDetails.cidade.trim();
      if (!resolvedEstado && geoDetails.estado) resolvedEstado = normalizeState(geoDetails.estado);
      if (
        (!resolvedCidade || !resolvedEstado || !resolvedRua || !resolvedBairro || !hasStreetNum(resolvedRua)) &&
        geoDetails.formattedAddress
      ) {
        const parsed = extractCityAndStateFromText(geoDetails.formattedAddress);
        if ((!resolvedRua || (!hasStreetNum(resolvedRua) && hasStreetNum(parsed.rua || ''))) && parsed.rua) {
          resolvedRua = parsed.rua.trim();
        }
        if (!resolvedBairro && parsed.bairro) resolvedBairro = parsed.bairro.trim();
        if (!resolvedCidade && parsed.cidade) resolvedCidade = parsed.cidade.trim();
        if (!resolvedEstado && parsed.estado) resolvedEstado = normalizeState(parsed.estado);
      }
    } catch (geoErr: any) {
      if (geoErr?.message?.includes('só podem ser incluídas no Brasil')) {
        throw geoErr;
      }
    }
  }

  const hasValidUf = isValidBrazilUF(resolvedEstado);
  const confirmedBrazil = hasValidUf ? true : await checkIfCoordsInBrazil(latNum, lngNum);
  if (!confirmedBrazil || (resolvedEstado && !hasValidUf)) {
    throw new Error('Ocorrências no Multei só podem ser incluídas no Brasil.');
  }

  const { db, storage } = getFirebaseServices();

  // 1. Gera referência com ID nativo do Firestore na coleção "ocorrencias"
  const newDocRef = doc(collection(db, OCORRENCIAS_COLLECTION));
  const id = newDocRef.id;

  // 2. Converte a foto WebP (Base64) para binário e faz upload em /ocorrencias/{id}.webp (com retry automático em caso de oscilação de rede móvel)
  let fotoUrl = '';
  if (incident.foto) {
    const { bytes, contentType } = base64ToUint8Array(incident.foto);
    const imageFileRef = storageRef(storage, `ocorrencias/${id}.webp`);
    const uploadMeta = {
      contentType: contentType || 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    };
    try {
      await uploadBytes(imageFileRef, bytes, uploadMeta);
    } catch {
      await new Promise((r) => setTimeout(r, 600));
      await uploadBytes(imageFileRef, bytes, uploadMeta);
    }
    fotoUrl = await getDownloadURL(imageFileRef);
    await seedIncidentImageCache(fotoUrl, bytes, contentType || 'image/webp');
    recentIncidentBase64Memory.set(id, incident.foto);
    if (fotoUrl) {
      recentIncidentBase64Memory.set(fotoUrl, incident.foto);
    }
  }

  // 2b. Se houver 2ª foto (infrações de trânsito), faz upload em /ocorrencias/{id}_2.webp
  let fotoUrl2 = '';
  if (incident.foto2) {
    const { bytes: bytes2, contentType: contentType2 } = base64ToUint8Array(incident.foto2);
    const imageFileRef2 = storageRef(storage, `ocorrencias/${id}_2.webp`);
    const uploadMeta2 = {
      contentType: contentType2 || 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    };
    try {
      await uploadBytes(imageFileRef2, bytes2, uploadMeta2);
    } catch {
      await new Promise((r) => setTimeout(r, 600));
      await uploadBytes(imageFileRef2, bytes2, uploadMeta2);
    }
    fotoUrl2 = await getDownloadURL(imageFileRef2);
    await seedIncidentImageCache(fotoUrl2, bytes2, contentType2 || 'image/webp');
    if (fotoUrl2) {
      recentIncidentBase64Memory.set(fotoUrl2, incident.foto2);
    }
  }

  const fotosUrls = [fotoUrl, fotoUrl2].filter(Boolean);

  // 3. Calcula o geohash das coordenadas
  const latitude = Number(incident.latitude);
  const longitude = Number(incident.longitude);
  const geohash = geohashForLocation([latitude, longitude]);
  const dataIso = incident.data || new Date().toISOString();

  const resolvedDescricao = (incident.descricao || '').trim().slice(0, 300);
  const isPossivelCredencial = Boolean(incident.possivel_credencial);
  const isPossivelDuplicidade = Boolean(!isPossivelCredencial && incident.possivel_duplicidade);
  const duplicidadeDeId = isPossivelDuplicidade ? (incident.duplicidade_de_id || '').trim() : '';
  const rotuloDuplicidade = isPossivelDuplicidade
    ? (incident.rotulo_duplicidade || 'Possível duplicidade').trim()
    : '';

  const effectiveAtivo = isPossivelCredencial
    ? false
    : incident.ativo !== undefined
      ? incident.ativo
      : true;
  const effectiveMotivoDenuncia = isPossivelCredencial
    ? (incident.motivo_denuncia || '').trim() || 'possível credencial a vista'
    : incident.motivo_denuncia || '';

  // 3b. Verifica correspondência com estabelecimento parceiro ativo (pin + raio + endereço)
  let matchedEstablishment: ReturnType<typeof matchEstablishmentForIncident> = null;
  if (effectiveAtivo && !isPossivelDuplicidade) {
    try {
      const activeEstablishments = await fetchActiveEstablishmentsCached(db);
      const candidate = matchEstablishmentForIncident(
        {
          latitude,
          longitude,
          rua: resolvedRua,
          cidade: resolvedCidade,
          estado: resolvedEstado
        },
        activeEstablishments
      );
      const refusedEstId = String(incident.estabelecimento_recusado_id || '').trim();
      if (candidate && candidate.establishment.id !== refusedEstId) {
        matchedEstablishment = candidate;
      }
    } catch {
      // Falha não-crítica na consulta de estabelecimentos não impede o registro da ocorrência
    }
  }

  const resolvedEstablishmentPiso = matchedEstablishment
    ? sanitizeSelectedEstablishmentFloor(
        incident.estabelecimento_piso,
        matchedEstablishment.establishment.pisos
      )
    : '';

  // 4. Monta e salva o documento na coleção "ocorrencias"
  const cityStateKeys = buildCityStateKeys(resolvedCidade, resolvedEstado);
  const docData: Record<string, any> = {
    id,
    data: dataIso,
    latitude,
    longitude,
    geohash,
    fotoUrl,
    fotoUrl2: fotoUrl2 || '',
    fotosUrls,
    natureza: incident.natureza || 'infracao_veicular',
    descricao: resolvedDescricao,
    ativo: effectiveAtivo,
    motivo_denuncia: effectiveMotivoDenuncia,
    possivel_credencial: isPossivelCredencial,
    cidade: resolvedCidade,
    estado: resolvedEstado,
    ...cityStateKeys,
    rua: resolvedRua,
    bairro: resolvedBairro,
    classificacao: resolvedClassificacao,
    verificacao: resolvedVerificacao,
    possivel_duplicidade: isPossivelDuplicidade,
    origem_duplicidade: isPossivelDuplicidade,
    duplicidade_de_id: duplicidadeDeId,
    rotulo_duplicidade: rotuloDuplicidade,
    ...(matchedEstablishment
      ? {
          estabelecimento_id: matchedEstablishment.establishment.id,
          estabelecimento_status: 'notificada',
          estabelecimento_notificada_em: dataIso,
          estabelecimento_match_distancia_m: matchedEstablishment.distanceMeters,
          ...(resolvedEstablishmentPiso ? { estabelecimento_piso: resolvedEstablishmentPiso } : {})
        }
      : {})
  };

  await setDoc(newDocRef, docData);

  // 4a. Se possível credencial foi detectada, marca imediatamente para revisão na coleção `reportadas` com "possível credencial a vista" e ativo: false
  if (isPossivelCredencial) {
    try {
      await setDoc(
        doc(db, REPORTADAS_COLLECTION, id),
        {
          id,
          ocorrenciaId: id,
          data: dataIso,
          data_report: dataIso,
          ultima_data_report: dataIso,
          latitude,
          longitude,
          geohash,
          fotoUrl,
          fotoUrl2: fotoUrl2 || '',
          fotosUrls,
          natureza: docData.natureza,
          descricao: resolvedDescricao,
          rua: resolvedRua,
          bairro: resolvedBairro,
          cidade: resolvedCidade,
          estado: resolvedEstado,
          ...cityStateKeys,
          classificacao: resolvedClassificacao,
          verificacao: resolvedVerificacao,
          ativo: false,
          possivel_credencial: true,
          possivel_duplicidade: false,
          origem_duplicidade: false,
          duplicidade_de_id: '',
          rotulo_duplicidade: '',
          motivo_denuncia: effectiveMotivoDenuncia,
          motivo_report: effectiveMotivoDenuncia,
          total_reports: 1,
          outras_revisoes_solicitadas: false,
          historico_reports: [
            {
              motivo: effectiveMotivoDenuncia,
              data: dataIso
            }
          ],
          revisada: false,
          status_revisao: 'pendente',
          resultado_revisao: ''
        },
        { merge: true }
      );
      void notifyMulteiLiveDelta('reportadas', 1, {
        cidade: resolvedCidade,
        estado: resolvedEstado,
        bairro: resolvedBairro,
        rua: resolvedRua,
        natureza: docData.natureza,
        ocorrenciaId: id,
        action: 'novo_report'
      });
    } catch (credRepErr) {
      console.warn('[firebaseService] Aviso ao registrar possível credencial em reportadas:', credRepErr);
    }
  }

  // 4b. Se for possível duplicidade, inclui automaticamente na coleção `reportadas` para averiguação no Painel Admin
  if (isPossivelDuplicidade) {
    const autoDuplicateReason = incident.motivo_duplicidade
      ? `Possível duplicidade detectada pelo Gemini: ${incident.motivo_duplicidade}`
      : 'Possível duplicidade detectada pelo sistema (registro nos últimos 2 min num raio de 10m com o mesmo veículo sob outro ângulo).';
    try {
      await setDoc(
        doc(db, REPORTADAS_COLLECTION, id),
        {
          id,
          ocorrenciaId: id,
          data: dataIso,
          data_report: dataIso,
          ultima_data_report: dataIso,
          latitude,
          longitude,
          geohash,
          fotoUrl,
          fotoUrl2: fotoUrl2 || '',
          fotosUrls,
          natureza: docData.natureza,
          descricao: resolvedDescricao,
          rua: resolvedRua,
          bairro: resolvedBairro,
          cidade: resolvedCidade,
          estado: resolvedEstado,
          ...cityStateKeys,
          classificacao: resolvedClassificacao,
          verificacao: resolvedVerificacao,
          ativo: docData.ativo,
          possivel_duplicidade: true,
          origem_duplicidade: true,
          duplicidade_de_id: duplicidadeDeId,
          rotulo_duplicidade: rotuloDuplicidade,
          motivo_denuncia: autoDuplicateReason,
          motivo_report: autoDuplicateReason,
          total_reports: 1,
          outras_revisoes_solicitadas: false,
          historico_reports: [
            {
              motivo: autoDuplicateReason,
              data: dataIso
            }
          ],
          revisada: false,
          resultado_revisao: ''
        },
        { merge: true }
      );
      void notifyMulteiLiveDelta('reportadas', 1, {
        cidade: resolvedCidade,
        estado: resolvedEstado,
        bairro: resolvedBairro,
        rua: resolvedRua,
        natureza: docData.natureza,
        ocorrenciaId: id,
        action: 'novo_report'
      });
      void notifyMulteiLiveDelta('denunciasPainel', 1, {
        cidade: resolvedCidade,
        estado: resolvedEstado,
        bairro: resolvedBairro,
        rua: resolvedRua,
        natureza: docData.natureza,
        ocorrenciaId: id,
        action: 'nova_ocorrencia'
      });
    } catch (repErr) {
      console.warn('[firebaseService] Aviso ao registrar possível duplicidade em reportadas:', repErr);
    }
  }

  // 5. Atualiza contadores em `estatisticas/resumo` (apenas se ativa e NÃO for possível duplicidade)
  if (docData.ativo && !isPossivelDuplicidade) {
    const isUrbana = docData.natureza === 'urbana';
    void notifyMulteiLiveDelta(isUrbana ? 'mobilidadeUrbana' : 'infracoesTransito', 1, {
      cidade: resolvedCidade,
      estado: resolvedEstado,
      bairro: resolvedBairro,
      rua: resolvedRua,
      natureza: docData.natureza,
      ocorrenciaId: id,
      estabelecimentoId: matchedEstablishment?.establishment.id,
      piso: resolvedEstablishmentPiso || undefined,
      action: 'nova_ocorrencia'
    });
    try {
      const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
      await setDoc(
        statsRef,
        {
          totalGeral: increment(1),
          [isUrbana ? 'mobilidadeUrbana' : 'infracoesTransito']: increment(1),
          updatedAt: dataIso
        },
        { merge: true }
      );
    } catch (statsErr) {
      console.warn('[firebaseService] Aviso ao atualizar estatísticas:', statsErr);
    }
  }

  // Só adiciona ao cache local de pinos ativos do mapa caso a ocorrência esteja ativa
  if (docData.ativo) {
    saveIncidentToLocalCache({
      id,
      timestamp: dataIso,
      latitude,
      longitude,
      geohash,
      natureza: docData.natureza,
      descricao: resolvedDescricao,
      rua: resolvedRua,
      bairro: resolvedBairro,
      cidade: resolvedCidade,
      estado: resolvedEstado,
      classificacao: resolvedClassificacao,
      verificacao: resolvedVerificacao,
      fotoUrl,
      fotoUrl2: fotoUrl2 || '',
      fotosUrls,
      maskedImageUrl: fotoUrl || incident.foto,
      description:
        [resolvedRua, resolvedBairro, resolvedCidade, resolvedEstado].filter(Boolean).join(' - ') ||
        'Infração registrada',
      ativo: docData.ativo,
      motivo_denuncia: docData.motivo_denuncia,
      possivel_credencial: isPossivelCredencial,
      possivel_duplicidade: isPossivelDuplicidade,
      duplicidade_de_id: duplicidadeDeId,
      rotulo_duplicidade: rotuloDuplicidade,
      ...(matchedEstablishment
        ? {
            estabelecimento_id: matchedEstablishment.establishment.id,
            estabelecimento_status: 'notificada',
            estabelecimento_notificada_em: dataIso,
            estabelecimento_match_distancia_m: matchedEstablishment.distanceMeters,
            ...(resolvedEstablishmentPiso ? { estabelecimento_piso: resolvedEstablishmentPiso } : {})
          }
        : {})
    });
  }

  return {
    success: true,
    id,
    fotoUrl,
    fotoUrl2: fotoUrl2 || '',
    fotosUrls,
    geohash,
    ativo: docData.ativo,
    motivo_denuncia: docData.motivo_denuncia,
    possivel_credencial: isPossivelCredencial,
    descricao: resolvedDescricao,
    rua: resolvedRua,
    bairro: resolvedBairro,
    cidade: resolvedCidade,
    estado: resolvedEstado,
    classificacao: resolvedClassificacao,
    verificacao: resolvedVerificacao,
    possivel_duplicidade: isPossivelDuplicidade,
    duplicidade_de_id: duplicidadeDeId,
    rotulo_duplicidade: rotuloDuplicidade,
    ...(matchedEstablishment
      ? {
          estabelecimento_id: matchedEstablishment.establishment.id,
          estabelecimento_status: 'notificada',
          estabelecimento_notificada_em: dataIso,
          estabelecimento_match_distancia_m: matchedEstablishment.distanceMeters,
          ...(resolvedEstablishmentPiso ? { estabelecimento_piso: resolvedEstablishmentPiso } : {})
        }
      : {})
  };
}

/**
 * Reporta uma ocorrência no Firestore consolidando na mesma entrada da coleção `reportadas` (`reportadas/{ocorrenciaId}`).
 * - A ocorrência NÃO é mais desativada: permanece `ativo: true` no mapa e recebe `em_revisao_denuncia: true`
 *   (+ `data_revisao_denuncia`), o que faz a foto ficar oculta para o público até a moderação decidir.
 * - Se a ocorrência já foi validada como `improcedente` pelo admin (Opção A), não volta a ocultar a foto:
 *   apenas incrementa `total_reports` (2ª, 3ª vez reportada) e `historico_reports` no mesmo documento em `reportadas`.
 */
export async function reportIncidentInFirebase(
  id: string,
  reason: string,
  incidentData?: Partial<ReportedIncident>
): Promise<{
  success: boolean;
  deactivated: boolean;
  flagged: boolean;
  totalReports: number;
  reviewFlaggedAt: string;
  reason: string;
}> {
  const cleanId = (id || '').trim();
  if (!cleanId || cleanId.length > 200 || cleanId.includes('/')) {
    throw new Error('ID da ocorrência inválido para denúncia.');
  }

  // Validação por allow-list (motivo predefinido + detalhes com limite de tamanho)
  const cleanReason = validateReportReason(reason);
  if (!cleanReason) {
    const err = new Error('Motivo da denúncia inválido.') as Error & { code?: string };
    err.code = 'INVALID_REPORT_REASON';
    throw err;
  }

  assertReportAllowedByRateLimit(cleanId);

  if (isFirebaseMockEnabled()) {
    const mockRes = await mockReportIncidentInFirebase(cleanId, cleanReason, incidentData);
    registerReportForRateLimit(cleanId);
    if (mockRes.flagged) {
      markIncidentUnderReportReviewInLocalCache(cleanId, mockRes.reviewFlaggedAt, cleanReason);
    }
    return mockRes;
  }

  const { db } = getFirebaseServices();
  const docRef = doc(db, OCORRENCIAS_COLLECTION, cleanId);
  let targetReportDocRef = doc(db, REPORTADAS_COLLECTION, cleanId);

  let wasActive = true;
  let wasPossibleDuplicate = Boolean(incidentData?.possivel_duplicidade);
  let existingData: Record<string, any> = {};
  let existingReportData: Record<string, any> = {};

  try {
    const [ocorrenciaSnap, reportSnap] = await Promise.all([
      getDoc(docRef),
      getDoc(targetReportDocRef)
    ]);

    if (ocorrenciaSnap.exists()) {
      existingData = ocorrenciaSnap.data() || {};
      wasActive = existingData.ativo !== false && String(existingData.ativo).toLowerCase() !== 'false';
      wasPossibleDuplicate = Boolean(
        existingData.possivel_duplicidade === true ||
          String(existingData.possivel_duplicidade).toLowerCase() === 'true'
      );
    }

    if (reportSnap.exists()) {
      existingReportData = reportSnap.data() || {};
    } else {
      // Verifica se já existe um documento na coleção reportadas para o mesmo ocorrenciaId (mesmo com ID gerado automaticamente no passado)
      const legacyQuery = query(
        collection(db, REPORTADAS_COLLECTION),
        where('ocorrenciaId', '==', cleanId)
      );
      const legacySnap = await getDocs(legacyQuery);
      if (!legacySnap.empty) {
        // Reutiliza o próprio documento existente para não criar um segundo registro duplicado
        targetReportDocRef = legacySnap.docs[0].ref;
        legacySnap.forEach((docItem) => {
          const d = docItem.data() || {};
          existingReportData = { ...existingReportData, ...d };
        });
      }
    }
  } catch {}

  const reportedAtIso = new Date().toISOString();

  // Verifica se já foi revisada e considerada improcedente pelo administrador (Opção A)
  const alreadyApprovedImprocedente =
    (existingReportData.revisada === true && existingReportData.resultado_revisao === 'improcedente') ||
    (existingData.revisada_admin === true && existingData.resultado_revisao === 'improcedente');

  const previousHistory: ReportHistoryEntry[] = Array.isArray(existingReportData.historico_reports)
    ? [...existingReportData.historico_reports]
    : existingReportData.motivo_report || existingReportData.motivo_denuncia
      ? [
          {
            motivo: String(existingReportData.motivo_report || existingReportData.motivo_denuncia),
            data: String(existingReportData.data_report || existingReportData.data || reportedAtIso)
          }
        ]
      : [];

  previousHistory.push({
    motivo: cleanReason,
    data: reportedAtIso,
    apos_revisao: alreadyApprovedImprocedente
  });

  const previousTotal = Number(existingReportData.total_reports || 0);
  const totalReports = Math.max(previousHistory.length, previousTotal + 1);
  const outrasRevisoesSolicitadas = totalReports > 1;

  const latitude = Number(existingData.latitude ?? existingReportData.latitude ?? incidentData?.latitude ?? 0);
  const longitude = Number(existingData.longitude ?? existingReportData.longitude ?? incidentData?.longitude ?? 0);
  const geohash =
    existingData.geohash ||
    existingReportData.geohash ||
    incidentData?.geohash ||
    (latitude && longitude ? geohashForLocation([latitude, longitude]) : '');

  // Opção A: se já foi validada como improcedente, apenas registra o novo report sem ocultar a foto novamente.
  // "Endereço incorreto" não envolve a foto: vai para a moderação sem ocultá-la.
  const isAddressOnly = isAddressOnlyReportReason(cleanReason);
  const shouldFlagForReview = wasActive && !alreadyApprovedImprocedente && !isAddressOnly;
  // Um reporte só de endereço nunca desfaz um "Em revisão de denúncia" já existente
  const keepExistingReviewFlag = isAddressOnly && isIncidentUnderReportReview(existingData);

  const resolvedFotoUrl =
    existingData.fotoUrl ||
    existingReportData.fotoUrl ||
    incidentData?.fotoUrl ||
    incidentData?.maskedImageUrl ||
    '';
  const resolvedFotoUrl2 =
    existingData.fotoUrl2 ||
    existingReportData.fotoUrl2 ||
    incidentData?.fotoUrl2 ||
    '';
  const resolvedFotosUrls = [resolvedFotoUrl, resolvedFotoUrl2].filter(Boolean);

  const reportDocData = {
    ...existingData,
    ...existingReportData,
    id: targetReportDocRef.id,
    ocorrenciaId: cleanId,
    data: existingData.data || existingReportData.data || incidentData?.timestamp || reportedAtIso,
    latitude,
    longitude,
    geohash,
    fotoUrl: resolvedFotoUrl,
    fotoUrl2: resolvedFotoUrl2,
    fotosUrls: resolvedFotosUrls,
    natureza: existingData.natureza || existingReportData.natureza || incidentData?.natureza || 'infracao_veicular',
    descricao: existingData.descricao ?? existingReportData.descricao ?? incidentData?.descricao ?? '',
    rua: existingData.rua ?? existingReportData.rua ?? incidentData?.rua ?? '',
    bairro: existingData.bairro ?? existingReportData.bairro ?? incidentData?.bairro ?? '',
    cidade: existingData.cidade ?? existingReportData.cidade ?? incidentData?.cidade ?? '',
    estado: existingData.estado ?? existingReportData.estado ?? incidentData?.estado ?? '',
    ...buildCityStateKeys(
      existingData.cidade ?? existingReportData.cidade ?? incidentData?.cidade ?? '',
      existingData.estado ?? existingReportData.estado ?? incidentData?.estado ?? ''
    ),
    classificacao: existingData.classificacao ?? existingReportData.classificacao ?? incidentData?.classificacao ?? '',
    verificacao: existingData.verificacao ?? existingReportData.verificacao ?? incidentData?.verificacao ?? '',
    possivel_duplicidade: wasPossibleDuplicate,
    origem_duplicidade: wasPossibleDuplicate,
    duplicidade_de_id: wasPossibleDuplicate
      ? (existingData.duplicidade_de_id ??
          existingReportData.duplicidade_de_id ??
          incidentData?.duplicidade_de_id ??
          '')
      : '',
    rotulo_duplicidade: wasPossibleDuplicate
      ? String(
          existingData.rotulo_duplicidade ||
            existingReportData.rotulo_duplicidade ||
            incidentData?.rotulo_duplicidade ||
            'Possível duplicidade'
        )
      : '',
    ativo: wasActive,
    [REPORT_REVIEW_FLAG_FIELD]: shouldFlagForReview || keepExistingReviewFlag,
    [REPORT_REVIEW_DATE_FIELD]: shouldFlagForReview
      ? reportedAtIso
      : String(existingReportData[REPORT_REVIEW_DATE_FIELD] || existingData[REPORT_REVIEW_DATE_FIELD] || ''),
    motivo_denuncia: cleanReason,
    motivo_report: cleanReason,
    data_report: existingReportData.data_report || reportedAtIso,
    ultima_data_report: reportedAtIso,
    total_reports: totalReports,
    outras_revisoes_solicitadas: outrasRevisoesSolicitadas,
    historico_reports: previousHistory,
    revisada: alreadyApprovedImprocedente ? true : false,
    status_revisao: alreadyApprovedImprocedente ? 'revisada' : 'pendente',
    resultado_revisao: alreadyApprovedImprocedente ? 'improcedente' : ''
  };

  await setDoc(targetReportDocRef, reportDocData, { merge: true });

  if (shouldFlagForReview) {
    // A ocorrência continua ativa no mapa (estatísticas inalteradas), mas com a foto oculta até a moderação
    await updateDoc(docRef, {
      [REPORT_REVIEW_FLAG_FIELD]: true,
      [REPORT_REVIEW_DATE_FIELD]: reportedAtIso,
      motivo_denuncia: cleanReason
    });
    markIncidentUnderReportReviewInLocalCache(cleanId, reportedAtIso, cleanReason);
  }

  registerReportForRateLimit(cleanId);

  void notifyMulteiLiveDelta('reportadas', 1, {
    cidade: String(reportDocData.cidade || ''),
    estado: String(reportDocData.estado || ''),
    bairro: String(reportDocData.bairro || ''),
    rua: String(reportDocData.rua || ''),
    natureza: String(reportDocData.natureza || ''),
    ocorrenciaId: cleanId,
    action: 'novo_report'
  });

  return {
    success: true,
    deactivated: false,
    flagged: shouldFlagForReview,
    totalReports,
    reviewFlaggedAt: shouldFlagForReview ? reportedAtIso : '',
    reason: cleanReason
  };
}

/**
 * Registra uma solicitação de "Problema Resolvido" para ocorrências de Mobilidade Urbana
 * na coleção `resolvidos` do Firestore (com upload da foto comprovante no Firebase Storage),
 * e marca na coleção `ocorrencias` que a ocorrência já foi sinalizada como resolvida e está sob validação.
 */
export async function submitUrbanResolutionToFirebase(
  payload: SaveUrbanResolutionPayload
): Promise<{
  success: boolean;
  id: string;
  fotoUrl: string;
}> {
  if (isFirebaseMockEnabled()) {
    return mockSubmitUrbanResolutionToFirebase(payload);
  }
  const ocorrenciaId = (payload.ocorrenciaId || '').trim();
  if (!ocorrenciaId) {
    throw new Error('ID da ocorrência ausente para registro de resolução.');
  }

  const descricao = (payload.descricao || '').trim().slice(0, 300);
  if (descricao.length < 10) {
    throw new Error('A breve descrição é obrigatória.');
  }

  if (!payload.foto) {
    throw new Error('A foto do local resolvido é obrigatória.');
  }

  const { db, storage } = getFirebaseServices();
  const ocorrenciaRef = doc(db, OCORRENCIAS_COLLECTION, ocorrenciaId);

  // Verifica se a ocorrência já foi sinalizada como resolvida no banco para evitar duplicidades
  try {
    const ocorrenciaSnap = await getDoc(ocorrenciaRef);
    if (ocorrenciaSnap.exists()) {
      const currentData = ocorrenciaSnap.data() || {};
      const alreadyPending =
        currentData.resolvido_em_validacao === true ||
        String(currentData.resolvido_em_validacao).toLowerCase() === 'true' ||
        currentData.status_resolucao === 'em_validacao';
      if (alreadyPending) {
        const dupErr = new Error('Esta ocorrência já foi sinalizada como resolvida e está sob validação.');
        (dupErr as any).code = 'ALREADY_IN_VALIDATION';
        throw dupErr;
      }
    }
  } catch (err: any) {
    if (err?.code === 'ALREADY_IN_VALIDATION') {
      throw err;
    }
  }

  const newDocRef = doc(collection(db, RESOLVIDOS_COLLECTION));
  const id = newDocRef.id;

  const { bytes, contentType } = base64ToUint8Array(payload.foto);
  let fotoUrl = '';
  try {
    const primaryRef = storageRef(storage, `resolvidos/${id}.webp`);
    await uploadBytes(primaryRef, bytes, {
      contentType: contentType || 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    });
    fotoUrl = await getDownloadURL(primaryRef);
  } catch {
    const fallbackRef = storageRef(storage, `ocorrencias/resolvido_${id}.webp`);
    await uploadBytes(fallbackRef, bytes, {
      contentType: contentType || 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    });
    fotoUrl = await getDownloadURL(fallbackRef);
  }

  const dataIso = new Date().toISOString();
  const inc = payload.incident || {};

  const docData = {
    id,
    ocorrenciaId,
    data: dataIso,
    fotoUrl,
    descricao,
    status: 'pendente',
    natureza: 'urbana',
    latitude: Number(inc.latitude || 0),
    longitude: Number(inc.longitude || 0),
    rua: inc.rua || '',
    bairro: inc.bairro || '',
    cidade: inc.cidade || '',
    estado: inc.estado || '',
    ...buildCityStateKeys(inc.cidade || '', inc.estado || ''),
    ocorrenciaFotoUrl: inc.fotoUrl || inc.maskedImageUrl || '',
    ocorrenciaDescricao: inc.descricao || '',
    contabilizado_estatisticas: true
  };

  await setDoc(newDocRef, docData);

  // Marca na coleção "ocorrencias" que esta ocorrência já foi sinalizada como resolvida e está sob validação
  try {
    await updateDoc(ocorrenciaRef, {
      resolvido_em_validacao: true,
      status_resolucao: 'em_validacao',
      resolvidoId: id,
      data_sinalizacao_resolvido: dataIso
    });
  } catch (ocErr) {
    console.warn('[firebaseService] Aviso ao atualizar status_resolucao em ocorrencias:', ocErr);
  }

  // Atualiza contador de resolvidos em `estatisticas/resumo` e emite +1 ao vivo no backend Nuxt
  adjustCachedStats({
    totalGeralDelta: 0,
    infracoesTransitoDelta: 0,
    mobilidadeUrbanaDelta: 0,
    resolvidosDelta: 1
  });
  try {
    const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
    await setDoc(
      statsRef,
      {
        resolvidos: increment(1),
        updatedAt: dataIso
      },
      { merge: true }
    );
  } catch (statsErr) {
    console.warn('[firebaseService] Aviso ao incrementar contador de resolvidos:', statsErr);
  }
  await notifyMulteiLiveDelta('resolvidos', 1, {
    cidade: String(docData.cidade || ''),
    estado: String(docData.estado || ''),
    bairro: String(docData.bairro || ''),
    rua: String(docData.rua || ''),
    natureza: 'urbana',
    ocorrenciaId,
    action: 'nova_resolucao'
  });

  // Atualiza também o cache local e regional para refletir o status imediatamente
  markIncidentResolvedInLocalCache(ocorrenciaId);

  return {
    success: true,
    id,
    fotoUrl
  };
}

const LIVE_BROADCAST_CHANNEL_NAME = 'multei_live_stats_channel_v1';

/**
 * Envia o evento anônimo de +1 (ou -1) para o backend do Nuxt (`/api/multei/live`)
 * e sincroniza abas abertas no mesmo navegador via `BroadcastChannel`.
 */
export async function notifyMulteiLiveDelta(
  category: MulteiLiveCategory,
  delta: 1 | -1 = 1,
  meta?: MulteiLiveEventMeta
): Promise<void> {
  if (typeof window === 'undefined') return;

  let dispatchedEvent: MulteiLiveDeltaEvent | null = null;

  try {
    const res = await fetch('/api/multei/live', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        category,
        delta,
        ...(meta || {})
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.event && typeof data.event.id === 'number') {
        dispatchedEvent = data.event as MulteiLiveDeltaEvent;
      }
    }
  } catch {
    // Falha silenciosa de rede — fallback local via BroadcastChannel abaixo
  }

  if (!dispatchedEvent) {
    dispatchedEvent = {
      id: Date.now(),
      category,
      delta,
      timestamp: Date.now(),
      ...(meta || {})
    };
  }

  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel(LIVE_BROADCAST_CHANNEL_NAME);
      bc.postMessage(dispatchedEvent);
      bc.close();
    }
  } catch {}

  try {
    localStorage.setItem('multei_live_last_event_v1', JSON.stringify(dispatchedEvent));
  } catch {}
}

const STATS_SESSION_STORAGE_KEY = 'multei_stats_session_v1';
let inMemoryLiveStatsEntry: { stats: MulteiStats; fetchedAt: number } | null = null;
let inFlightStatsPromise: Promise<MulteiStats> | null = null;

function loadSessionStatsEntry(): { stats: MulteiStats; fetchedAt: number } | null {
  if (inMemoryLiveStatsEntry && Date.now() - inMemoryLiveStatsEntry.fetchedAt < STATS_CACHE_TTL_MS) {
    return inMemoryLiveStatsEntry;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STATS_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed?.stats &&
        typeof parsed.fetchedAt === 'number' &&
        Date.now() - parsed.fetchedAt < STATS_CACHE_TTL_MS
      ) {
        inMemoryLiveStatsEntry = parsed;
        return parsed;
      }
    }
  } catch {}
  return null;
}

function loadCachedStatsEntry(): { stats: MulteiStats; fetchedAt: number } | null {
  const sessionEntry = loadSessionStatsEntry();
  if (sessionEntry) return sessionEntry;
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STATS_CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.stats && typeof parsed.fetchedAt === 'number') {
        return parsed;
      }
    }
  } catch {}
  return null;
}

function saveCachedStatsEntry(stats: MulteiStats) {
  const payload = {
    stats,
    fetchedAt: Date.now()
  };
  inMemoryLiveStatsEntry = payload;
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STATS_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
  try {
    localStorage.setItem(STATS_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

function adjustCachedStats(deltas: {
  totalGeralDelta: number;
  infracoesTransitoDelta: number;
  mobilidadeUrbanaDelta: number;
  resolvidosDelta: number;
}) {
  const cached = loadCachedStatsEntry();
  if (!cached) return;
  const s = cached.stats;
  const infracoesTransito = Math.max(0, Number(s.infracoesTransito || 0) + deltas.infracoesTransitoDelta);
  const mobilidadeUrbana = Math.max(0, Number(s.mobilidadeUrbana || 0) + deltas.mobilidadeUrbanaDelta);
  const resolvidos = Math.max(0, Number(s.resolvidos || 0) + deltas.resolvidosDelta);
  const totalGeral = Math.max(infracoesTransito + mobilidadeUrbana, Number(s.totalGeral || 0) + deltas.totalGeralDelta);
  saveCachedStatsEntry({
    totalGeral,
    infracoesTransito,
    mobilidadeUrbana,
    resolvidos,
    updatedAt: new Date().toISOString()
  });
}

/**
 * Recalcula as métricas a partir das coleções `ocorrencias` e `resolvidos`
 * e grava o documento único `estatisticas/resumo`.
 */
export async function recalculateAndSyncMulteiStats(forceRefresh = false): Promise<MulteiStats> {
  if (isFirebaseMockEnabled()) {
    return mockRecalculateAndSyncMulteiStats(forceRefresh);
  }
  if (!forceRefresh) {
    const cached = loadCachedStatsEntry();
    if (cached && Date.now() - cached.fetchedAt < STATS_CACHE_TTL_MS) {
      return cached.stats;
    }
  }

  const { db } = getFirebaseServices();
  const [ocorrenciasSnap, resolvidosSnap] = await Promise.all([
    getDocs(collection(db, OCORRENCIAS_COLLECTION)),
    getDocs(collection(db, RESOLVIDOS_COLLECTION))
  ]);

  let infracoesTransito = 0;
  let mobilidadeUrbana = 0;
  const resolvedIds = new Set<string>();

  ocorrenciasSnap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const isAtivo =
      d.ativo !== undefined && d.ativo !== ''
        ? d.ativo === true || String(d.ativo).toLowerCase() === 'true'
        : true;
    if (!isAtivo) return;

    const isPossivelDuplicidade = Boolean(
      d.possivel_duplicidade === true ||
        String(d.possivel_duplicidade).toLowerCase() === 'true'
    );
    if (isPossivelDuplicidade) return;

    if (d.natureza === 'urbana') {
      mobilidadeUrbana++;
    } else {
      infracoesTransito++;
    }

    const statusRes = String(d.status_resolucao || '').toLowerCase();
    const isResolvidoOc = Boolean(
      d.resolvido === true ||
        String(d.resolvido).toLowerCase() === 'true' ||
        statusRes === 'resolvido' ||
        statusRes === 'em_validacao' ||
        d.resolvido_em_validacao === true ||
        String(d.resolvido_em_validacao).toLowerCase() === 'true'
    );
    if (isResolvidoOc && statusRes !== 'improcedente') {
      resolvedIds.add(docSnap.id);
    }
  });

  // Decisões registradas em `resolvidos` têm prioridade: uma correção rejeitada (improcedente) não conta,
  // mesmo que a ocorrência tenha ficado com marcação antiga de "em validação"/"resolvido".
  const validResolutionIds = new Set<string>();
  const rejectedResolutionIds = new Set<string>();
  resolvidosSnap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const statusRaw = String(d.status || '').toLowerCase();
    const resultadoRaw = String(d.resultado_revisao || '').toLowerCase();
    const key = String(d.ocorrenciaId || docSnap.id || '').trim();
    if (!key) return;
    if (statusRaw === 'improcedente' || resultadoRaw === 'improcedente') {
      rejectedResolutionIds.add(key);
      return;
    }
    validResolutionIds.add(key);
    resolvedIds.add(key);
  });
  for (const id of rejectedResolutionIds) {
    if (!validResolutionIds.has(id)) resolvedIds.delete(id);
  }

  const resolvidos = resolvedIds.size;
  const totalGeral = infracoesTransito + mobilidadeUrbana;
  const updatedAt = new Date().toISOString();

  const stats: MulteiStats = {
    totalGeral,
    infracoesTransito,
    mobilidadeUrbana,
    resolvidos,
    updatedAt
  };

  saveCachedStatsEntry(stats);

  try {
    const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
    await setDoc(statsRef, stats, { merge: true });
  } catch (err) {
    console.warn('[firebaseService] Aviso ao gravar estatisticas/resumo inicial:', err);
  }

  return stats;
}

/**
 * Busca o documento `estatisticas/resumo` no Firebase (exibindo imediatamente o cache se houver)
 * para garantir que o painel de estatísticas ao vivo sempre reflita o valor real de `resolvidos`.
 */
export async function fetchMulteiStatsOnce(
  onCached?: (stats: MulteiStats) => void,
  options?: { forceRefresh?: boolean }
): Promise<MulteiStats> {
  if (isFirebaseMockEnabled()) {
    return mockFetchMulteiStatsOnce(onCached, options);
  }
  const cachedEntry = loadCachedStatsEntry();
  if (cachedEntry?.stats && onCached) {
    onCached(cachedEntry.stats);
  }

  if (!options?.forceRefresh && inFlightStatsPromise) {
    return await inFlightStatsPromise;
  }

  const fetchPromise = (async (): Promise<MulteiStats> => {
    try {
      const { db } = getFirebaseServices();
      const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
      const snap = await getDocFromServer(statsRef).catch(() => getDoc(statsRef));

      if (snap.exists()) {
        const d = snap.data() || {};
        if (
          typeof d.totalGeral === 'number' ||
          typeof d.resolvidos === 'number' ||
          typeof d.infracoesTransito === 'number' ||
          typeof d.mobilidadeUrbana === 'number'
        ) {
          const infracoesTransito = Math.max(0, Number(d.infracoesTransito || 0));
          const mobilidadeUrbana = Math.max(0, Number(d.mobilidadeUrbana || 0));
          const resolvidos = Math.max(0, Number(d.resolvidos || 0));
          const totalGeral = Math.max(
            infracoesTransito + mobilidadeUrbana,
            Number(d.totalGeral || 0)
          );
          const nextStats: MulteiStats = {
            totalGeral,
            infracoesTransito,
            mobilidadeUrbana,
            resolvidos,
            instalacoesApp: Math.max(0, Number(d.instalacoesApp || 0)),
            instalacoesAndroid: Math.max(0, Number(d.instalacoesAndroid || 0)),
            instalacoesIos: Math.max(0, Number(d.instalacoesIos || 0)),
            instalacoesDesktop: Math.max(0, Number(d.instalacoesDesktop || 0)),
            updatedAt: d.updatedAt ? String(d.updatedAt) : undefined
          };
          saveCachedStatsEntry(nextStats);
          return nextStats;
        }
      }

      return await recalculateAndSyncMulteiStats(true);
    } catch (err) {
      console.warn('[firebaseService] Aviso ao buscar estatísticas únicas no Firebase:', err);
      if (cachedEntry?.stats) {
        return cachedEntry.stats;
      }
      throw err;
    }
  })();

  inFlightStatsPromise = fetchPromise;
  try {
    return await fetchPromise;
  } finally {
    inFlightStatsPromise = null;
  }
}

/**
 * Assina em tempo real o documento único `estatisticas/resumo` no Firestore,
 * garantindo sincronização imediata do painel de estatísticas ao vivo sempre que
 * `resolvidos`, `infracoesTransito`, `mobilidadeUrbana` ou `totalGeral` forem alterados.
 */
export function subscribeToMulteiStatsDocument(
  onUpdate: (stats: MulteiStats) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  if (isFirebaseMockEnabled()) {
    return mockSubscribeToMulteiStatsDocument(onUpdate);
  }
  try {
    const { db } = getFirebaseServices();
    const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
    return onSnapshot(
      statsRef,
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() || {};
        if (
          typeof d.totalGeral !== 'number' &&
          typeof d.resolvidos !== 'number' &&
          typeof d.infracoesTransito !== 'number' &&
          typeof d.mobilidadeUrbana !== 'number'
        ) {
          return;
        }
        const infracoesTransito = Math.max(0, Number(d.infracoesTransito || 0));
        const mobilidadeUrbana = Math.max(0, Number(d.mobilidadeUrbana || 0));
        const resolvidos = Math.max(0, Number(d.resolvidos || 0));
        const totalGeral = Math.max(
          infracoesTransito + mobilidadeUrbana,
          Number(d.totalGeral || 0)
        );
        const nextStats: MulteiStats = {
          totalGeral,
          infracoesTransito,
          mobilidadeUrbana,
          resolvidos,
          instalacoesApp: Math.max(0, Number(d.instalacoesApp || 0)),
          instalacoesAndroid: Math.max(0, Number(d.instalacoesAndroid || 0)),
          instalacoesIos: Math.max(0, Number(d.instalacoesIos || 0)),
          instalacoesDesktop: Math.max(0, Number(d.instalacoesDesktop || 0)),
          updatedAt: d.updatedAt ? String(d.updatedAt) : undefined
        };
        saveCachedStatsEntry(nextStats);
        onUpdate(nextStats);
      },
      (err) => {
        console.warn('[firebaseService] Aviso no listener de estatisticas/resumo:', err);
      }
    );
  } catch {
    return () => {};
  }
}

/**
 * Conecta ao canal de eventos em tempo real gerenciado pelo backend do Nuxt (`/api/multei/live`)
 * via BroadcastChannel + evento `storage` (instantâneo entre abas) + polling JSON leve não-bloqueante,
 * aplicando incrementos (+1 / -1) na tela sem manter conexões HTTP/1.1 presas.
 */
export function subscribeToMulteiLiveEvents(
  onDelta: (evt: MulteiLiveDeltaEvent) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const seenEventIds = new Set<number>();
  let lastSeenId = 0;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let broadcastChannel: BroadcastChannel | null = null;
  let isClosed = false;

  const processIncomingEvent = (raw: unknown) => {
    if (isClosed || !raw || typeof raw !== 'object') return;
    const evt = raw as Partial<MulteiLiveDeltaEvent>;
    const id = Number(evt.id);
    const delta = evt.delta === -1 ? -1 : evt.delta === 1 ? 1 : null;
    const category = evt.category;

    if (
      !Number.isFinite(id) ||
      !delta ||
      (category !== 'infracoesTransito' &&
        category !== 'mobilidadeUrbana' &&
        category !== 'resolvidos' &&
        category !== 'reportadas' &&
        category !== 'denunciasPainel')
    ) {
      return;
    }

    if (seenEventIds.has(id)) return;
    seenEventIds.add(id);
    if (id > lastSeenId) {
      lastSeenId = id;
    }

    if (
      category === 'infracoesTransito' ||
      category === 'mobilidadeUrbana' ||
      category === 'resolvidos'
    ) {
      adjustCachedStats({
        totalGeralDelta: category === 'resolvidos' ? 0 : delta,
        infracoesTransitoDelta: category === 'infracoesTransito' ? delta : 0,
        mobilidadeUrbanaDelta: category === 'mobilidadeUrbana' ? delta : 0,
        resolvidosDelta: category === 'resolvidos' ? delta : 0
      });
    }

    onDelta({
      id,
      category,
      delta,
      timestamp: Number(evt.timestamp) || Date.now(),
      ...(evt.cidade ? { cidade: String(evt.cidade) } : {}),
      ...(evt.estado ? { estado: String(evt.estado) } : {}),
      ...(evt.bairro ? { bairro: String(evt.bairro) } : {}),
      ...(evt.rua ? { rua: String(evt.rua) } : {}),
      ...(evt.natureza ? { natureza: String(evt.natureza) } : {}),
      ...(evt.ocorrenciaId ? { ocorrenciaId: String(evt.ocorrenciaId) } : {}),
      ...(evt.action ? { action: evt.action } : {})
    });
  };

  const pollOnce = async () => {
    if (isClosed) return;
    try {
      const url = `/api/multei/live?mode=poll&since=${encodeURIComponent(lastSeenId)}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (lastSeenId === 0 && typeof data?.latestId === 'number') {
        lastSeenId = data.latestId;
        return;
      }
      if (Array.isArray(data?.events)) {
        for (const item of data.events) {
          processIncomingEvent(item);
        }
      }
      if (typeof data?.latestId === 'number' && data.latestId > lastSeenId) {
        lastSeenId = data.latestId;
      }
    } catch {}
  };

  // 1. Inicializa o cursor de eventos sem manter conexão HTTP aberta
  void pollOnce();

  // 2. Reconciliação leve a cada 5s via JSON curto (não bloqueia conexões HTTP/1.1 nem o servidor dev do Nuxt)
  pollTimer = setInterval(() => {
    void pollOnce();
  }, 5_000);

  // 3. Sincronização instantânea (0ms) entre abas do mesmo navegador via BroadcastChannel e localStorage
  if ('BroadcastChannel' in window) {
    try {
      broadcastChannel = new BroadcastChannel(LIVE_BROADCAST_CHANNEL_NAME);
      broadcastChannel.onmessage = (e: MessageEvent) => {
        processIncomingEvent(e.data);
      };
    } catch {}
  }

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === 'multei_live_last_event_v1' && e.newValue) {
      try {
        processIncomingEvent(JSON.parse(e.newValue));
      } catch {}
    }
  };
  window.addEventListener('storage', handleStorageEvent);

  return () => {
    isClosed = true;
    window.removeEventListener('storage', handleStorageEvent);
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (broadcastChannel) {
      try {
        broadcastChannel.close();
      } catch {}
      broadcastChannel = null;
    }
  };
}

/**
 * Mantido por compatibilidade: busca inicialmente do Firebase uma única vez
 * e assina o canal de eventos em tempo real do backend Nuxt.
 */
export function subscribeToMulteiStats(
  onUpdate: (stats: MulteiStats) => void,
  onError?: (err: unknown) => void
): () => void {
  let currentStats: MulteiStats = {
    totalGeral: 0,
    infracoesTransito: 0,
    mobilidadeUrbana: 0,
    resolvidos: 0
  };

  fetchMulteiStatsOnce((cached) => {
    currentStats = { ...cached };
    onUpdate(currentStats);
  })
    .then((fresh) => {
      currentStats = { ...fresh };
      onUpdate(currentStats);
    })
    .catch((err) => {
      if (onError) onError(err);
    });

  const unsubscribeLive = subscribeToMulteiLiveEvents((evt) => {
    if (evt.category === 'infracoesTransito') {
      currentStats.infracoesTransito = Math.max(0, currentStats.infracoesTransito + evt.delta);
      currentStats.totalGeral = Math.max(
        currentStats.infracoesTransito + currentStats.mobilidadeUrbana,
        currentStats.totalGeral + evt.delta
      );
    } else if (evt.category === 'mobilidadeUrbana') {
      currentStats.mobilidadeUrbana = Math.max(0, currentStats.mobilidadeUrbana + evt.delta);
      currentStats.totalGeral = Math.max(
        currentStats.infracoesTransito + currentStats.mobilidadeUrbana,
        currentStats.totalGeral + evt.delta
      );
    } else if (evt.category === 'resolvidos') {
      currentStats.resolvidos = Math.max(0, currentStats.resolvidos + evt.delta);
    }
    currentStats.updatedAt = new Date(evt.timestamp).toISOString();
    onUpdate({ ...currentStats });
  });

  return unsubscribeLive;
}

function loadIncidentsFromLocalCache(): ReportedIncident[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('multei_cached_incidents');
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}
  return [];
}

function saveIncidentToLocalCache(inc: ReportedIncident) {
  if (typeof window === 'undefined') return;
  try {
    const list = loadIncidentsFromLocalCache().filter((item) => item.id !== inc.id);
    list.unshift(inc);
    localStorage.setItem('multei_cached_incidents', JSON.stringify(list));
  } catch {}

  try {
    const entries = loadRegionCacheEntries().map((entry) => {
      const distKm = distanceBetween([entry.centerLat, entry.centerLng], [inc.latitude, inc.longitude]);
      if (distKm * 1000 <= entry.radiusMeters) {
        const filtered = (entry.incidents || []).filter((item) => item.id !== inc.id);
        return {
          ...entry,
          incidents: [inc, ...filtered]
        };
      }
      return entry;
    });
    saveRegionCacheEntries(entries);
  } catch {}

  if (!inc.possivel_duplicidade) {
    const isUrbana = inc.natureza === 'urbana';
    adjustCachedStats({
      totalGeralDelta: 1,
      infracoesTransitoDelta: isUrbana ? 0 : 1,
      mobilidadeUrbanaDelta: isUrbana ? 1 : 0,
      resolvidosDelta: 0
    });
  }
}

function removeIncidentFromLocalCache(id: string) {
  if (typeof window === 'undefined') return;
  try {
    const cached = loadIncidentsFromLocalCache();
    const updated = cached.filter((inc) => inc.id !== id);
    localStorage.setItem('multei_cached_incidents', JSON.stringify(updated));
  } catch {}

  try {
    const entries = loadRegionCacheEntries().map((entry) => ({
      ...entry,
      incidents: (entry.incidents || []).filter((inc) => inc.id !== id)
    }));
    saveRegionCacheEntries(entries);
  } catch {}
}

/**
 * Atualiza a ocorrência reportada nos caches locais (lista + regiões) marcando `em_revisao_denuncia`
 * e removendo as URLs de foto, para que um fetch servido pelo cache não reverta o estado sinalizado.
 */
function markIncidentUnderReportReviewInLocalCache(ocorrenciaId: string, flaggedAtIso: string, reason: string) {
  if (typeof window === 'undefined') return;
  const patch = (item: ReportedIncident): ReportedIncident =>
    item.id === ocorrenciaId
      ? stripPhotosFromFlaggedIncident({
          ...item,
          ativo: true,
          em_revisao_denuncia: true,
          data_revisao_denuncia: flaggedAtIso,
          motivo_denuncia: reason
        })
      : item;

  try {
    const cached = loadIncidentsFromLocalCache();
    localStorage.setItem('multei_cached_incidents', JSON.stringify(cached.map(patch)));
  } catch {}

  try {
    const entries = loadRegionCacheEntries().map((entry) => ({
      ...entry,
      incidents: (entry.incidents || []).map(patch)
    }));
    saveRegionCacheEntries(entries);
  } catch {}
}

function markIncidentResolvedInLocalCache(ocorrenciaId: string) {
  if (typeof window === 'undefined') return;
  try {
    const cached = loadIncidentsFromLocalCache();
    const updated = cached.map((item) =>
      item.id === ocorrenciaId
        ? {
            ...item,
            resolvido_em_validacao: true,
            status_resolucao: 'em_validacao'
          }
        : item
    );
    localStorage.setItem('multei_cached_incidents', JSON.stringify(updated));
  } catch {}

  try {
    const entries = loadRegionCacheEntries().map((entry) => ({
      ...entry,
      incidents: (entry.incidents || []).map((item) =>
        item.id === ocorrenciaId
          ? {
              ...item,
              resolvido_em_validacao: true,
              status_resolucao: 'em_validacao'
            }
          : item
      )
    }));
    saveRegionCacheEntries(entries);
  } catch {}
}

const IMAGE_CACHE_NAME = 'multei-images-cache-v2';
const inMemoryImageBlobUrls = new Map<string, string>();

/**
 * Pré-armazena no cache local (memória + CacheStorage do navegador) a imagem recém-enviada,
 * evitando novo download ao visualizar a própria ocorrência.
 */
export async function seedIncidentImageCache(
  url: string,
  bytes: Uint8Array,
  contentType = 'image/webp'
): Promise<void> {
  if (!url || typeof window === 'undefined') return;
  try {
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: contentType });
    if (!inMemoryImageBlobUrls.has(url)) {
      inMemoryImageBlobUrls.set(url, URL.createObjectURL(blob));
    }
    if ('caches' in window) {
      const cache = await window.caches.open(IMAGE_CACHE_NAME);
      const response = new Response(blob, {
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000, immutable'
        }
      });
      await cache.put(url, response);
    }
  } catch {}
}

/**
 * Retorna a URL da imagem a partir do cache permanente do cliente (memória ou CacheStorage),
 * garantindo que uma foto já baixada nunca precise ser baixada novamente do Firebase Storage.
 */
export async function getCachedIncidentImageUrl(url: string): Promise<string> {
  if (!url || typeof window === 'undefined') return url;
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (isFirebaseMockEnabled() && url.startsWith('/api/multei/mock-photo')) {
    return resolveMockPhotoUrl(url);
  }

  const existingMemoryUrl = inMemoryImageBlobUrls.get(url);
  if (existingMemoryUrl) {
    return existingMemoryUrl;
  }

  if ('caches' in window) {
    try {
      const cache = await window.caches.open(IMAGE_CACHE_NAME);
      const cachedResponse = await cache.match(url, { ignoreVary: true });
      if (cachedResponse) {
        if (cachedResponse.ok && cachedResponse.type !== 'opaque') {
          const blob = await cachedResponse.blob();
          if (blob.size > 0) {
            const objUrl = URL.createObjectURL(blob);
            inMemoryImageBlobUrls.set(url, objUrl);
            return objUrl;
          }
        }
        // Se for resposta opaque salva pelo Service Worker (sw-image-cache.js),
        // o próprio Service Worker entregará do disco sem chamar a rede.
        return url;
      }

      // Se ainda não estiver no CacheStorage, tenta buscar via fetch com cache forçado (e fallback 'reload' caso o cache HTTP de disco antigo esteja sem o header CORS)
      const netResponse = await fetch(url, { mode: 'cors', credentials: 'omit', cache: 'force-cache' }).catch(() =>
        fetch(url, { mode: 'cors', credentials: 'omit', cache: 'reload' })
      );
      if (netResponse.ok) {
        try {
          await cache.put(url, netResponse.clone());
        } catch {}
        const blob = await netResponse.blob();
        if (blob.size > 0) {
          const objUrl = URL.createObjectURL(blob);
          inMemoryImageBlobUrls.set(url, objUrl);
          return objUrl;
        }
      }
    } catch {
      // Caso o bucket não tenha cabeçalho CORS para fetch JS, o Service Worker (sw-image-cache.js)
      // intercepta a tag <img> diretamente e faz o cache em CacheStorage no modo no-cors.
    }
  }

  return url;
}

/**
 * Resolve o perfil do usuário autenticado na coleção `usuarios` do Firestore (`admin` ou `parceiro`).
 * Caso a coleção `usuarios` ainda esteja vazia no primeiro acesso, registra o primeiro usuário autenticado como `admin`.
 */
const recentPanelProfileCache = new Map<string, { profile: MulteiPanelUserProfile; fetchedAt: number }>();
const inFlightPanelProfilePromises = new Map<string, Promise<MulteiPanelUserProfile>>();
const PANEL_PROFILE_CACHE_TTL_MS = 60_000;

export function invalidatePanelProfileCache(uid?: string) {
  if (uid) {
    recentPanelProfileCache.delete(uid);
  } else {
    recentPanelProfileCache.clear();
  }
}

export async function resolveMulteiPanelUserProfile(
  user: User,
  options?: { forceRefresh?: boolean }
): Promise<MulteiPanelUserProfile> {
  if (isFirebaseMockEnabled()) {
    return mockResolveMulteiPanelUserProfile(user, options);
  }
  if (!options?.forceRefresh && user?.uid) {
    const cached = recentPanelProfileCache.get(user.uid);
    if (cached && Date.now() - cached.fetchedAt < PANEL_PROFILE_CACHE_TTL_MS) {
      return cached.profile;
    }
    const inflight = inFlightPanelProfilePromises.get(user.uid);
    if (inflight) {
      return await inflight;
    }
  }

  const runResolve = async (): Promise<MulteiPanelUserProfile> => {
    const { db, auth } = getFirebaseServices();
    const email = (user.email || '').trim().toLowerCase();
    const authDisplayName = (user.displayName || '').trim();

    const normalizeDocFields = (rawDoc: Record<string, any>): Record<string, any> => {
      const out: Record<string, any> = { ...rawDoc };
      for (const [k, v] of Object.entries(rawDoc || {})) {
        out[k.trim().toLowerCase()] = v;
      }
      return out;
    };

    const hasNameInDoc = (rawDoc: Record<string, any>): boolean => {
      const d = normalizeDocFields(rawDoc);
      return Boolean(
        String(d.nome ?? d.name ?? d.primeiro_nome ?? d.sobrenome ?? d.lastname ?? '').trim()
      );
    };

    const isDocActive = (rawDoc: Record<string, any>): boolean => {
      const d = normalizeDocFields(rawDoc);
      if (d.ativo === false || String(d.ativo).trim().toLowerCase() === 'false') {
        return false;
      }
      return true;
    };

    const buildProfileFromDoc = (rawDoc: Record<string, any>): MulteiPanelUserProfile => {
      const d = normalizeDocFields(rawDoc);
      const rawRole = String(d.role || d.tipo || d.cargo || d.perfil || 'admin').trim().toLowerCase();
      const role: MulteiUserRole =
        rawRole === 'parceria_estabelecimento' || rawRole === 'estabelecimento'
          ? 'parceria_estabelecimento'
          : rawRole === 'parceria' || rawRole === 'parceiro'
            ? 'parceria'
            : 'admin';
      const nome = String(d.nome ?? d.name ?? d.primeiro_nome ?? '').trim() || undefined;
      const sobrenome = String(d.sobrenome ?? d.lastname ?? d.ultimo_nome ?? '').trim() || undefined;
      const joinedName = [nome, sobrenome].filter(Boolean).join(' ').trim();
      const nomeCompleto = joinedName || authDisplayName || undefined;
      const ativo = isDocActive(rawDoc);
      const estabelecimentoId = String(d.estabelecimentoid ?? rawDoc.estabelecimentoId ?? '').trim() || undefined;
      const estabelecimentoNome =
        String(d.estabelecimentonome ?? rawDoc.estabelecimentoNome ?? '').trim() || undefined;

      return {
        uid: user.uid,
        email: d.email ? String(d.email).trim() : email,
        nome: nome || nomeCompleto,
        sobrenome,
        nomeCompleto,
        role,
        cidade: d.cidade ? String(d.cidade).trim() : undefined,
        estado: d.estado ? String(d.estado).trim() : undefined,
        estabelecimentoId,
        estabelecimentoNome,
        ativo
      };
    };

    const isRetryableFirestoreError = (err: any): boolean => {
      const code = String(err?.code || '').toLowerCase();
      const msg = String(err?.message || '').toLowerCase();
      return (
        code.includes('permission-denied') ||
        code.includes('unauthenticated') ||
        code.includes('unavailable') ||
        code.includes('deadline-exceeded') ||
        code.includes('failed-precondition') ||
        msg.includes('missing or insufficient permissions') ||
        msg.includes('network')
      );
    };

    const throwIfDisabled = async (raw: Record<string, any>) => {
      if (!isDocActive(raw)) {
        await signOut(auth);
        const disabledErr: any = new Error(
          'Sua conta está desativada no painel. Entre em contato com o administrador.'
        );
        disabledErr.code = 'auth/user-disabled';
        throw disabledErr;
      }
    };

    const matchUserDoc = (docId: string, raw: Record<string, any>): boolean => {
      const d = normalizeDocFields(raw);
      const docEmail = String(d.email || d['e-mail'] || '').trim().toLowerCase();
      const docUid = String(d.uid || d.id || '').trim();
      return (
        docId === user.uid ||
        (Boolean(email) && docId.toLowerCase() === email) ||
        (Boolean(email) && docEmail === email) ||
        (Boolean(docUid) && docUid === user.uid)
      );
    };

    let hadDirectReadError = false;
    let hadFallbackQueryError = false;
    let fallbackDocData: Record<string, any> | null = null;

    // 1. Busca direta pelo documento `usuarios/{uid}` (custo: apenas 1 leitura)
    // Caso ocorra falha transitória de permissão/sincronização do token logo após o login,
    // força a atualização do ID token e tenta mais 1 vez antes de recorrer aos fallbacks.
    if (user.uid) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          if (attempt === 1) {
            try {
              await user.getIdToken(true);
            } catch {}
            await new Promise((resolve) => setTimeout(resolve, 250));
          }
          const directSnap = await getDoc(doc(db, USUARIOS_COLLECTION, user.uid));
          hadDirectReadError = false;
          if (directSnap.exists()) {
            const raw = directSnap.data() || {};
            await throwIfDisabled(raw);
            return buildProfileFromDoc(raw);
          }
          break;
        } catch (err: any) {
          if (err?.code === 'auth/user-disabled') {
            throw err;
          }
          hadDirectReadError = true;
          if (attempt === 0 && isRetryableFirestoreError(err)) {
            continue;
          }
          console.warn(
            `[firebaseService] Falha ao ler perfil direto em '${USUARIOS_COLLECTION}':`,
            err?.code || err?.message || err
          );
          break;
        }
      }
    }

    // 2. Fallback direcionado (documentos legados sem ID igual ao UID):
    // consulta apenas `usuarios` filtrada por e-mail / uid (compatível com regras de parceria)
    const targetedQueries = [];
    if (email) {
      targetedQueries.push(
        query(collection(db, USUARIOS_COLLECTION), where('email', '==', email), limit(5))
      );
    }
    if (user.uid) {
      targetedQueries.push(
        query(collection(db, USUARIOS_COLLECTION), where('uid', '==', user.uid), limit(5))
      );
    }

    for (const q of targetedQueries) {
      try {
        const snap = await getDocs(q);
        if (snap.empty) continue;
        for (const docSnap of snap.docs) {
          const raw = docSnap.data() || {};
          if (!matchUserDoc(docSnap.id, raw)) continue;
          await throwIfDisabled(raw);
          if (hasNameInDoc(raw)) {
            return buildProfileFromDoc(raw);
          }
          if (!fallbackDocData) {
            fallbackDocData = raw;
          }
        }
        if (fallbackDocData) {
          return buildProfileFromDoc(fallbackDocData);
        }
      } catch (err: any) {
        if (err?.code === 'auth/user-disabled') {
          throw err;
        }
        hadFallbackQueryError = true;
      }
    }

    // 2b. Documento legado indexado pelo próprio e-mail em `usuarios/{email}`
    if (email && email !== user.uid) {
      try {
        const emailSnap = await getDoc(doc(db, USUARIOS_COLLECTION, email));
        if (emailSnap.exists()) {
          const raw = emailSnap.data() || {};
          await throwIfDisabled(raw);
          return buildProfileFromDoc(raw);
        }
      } catch (err: any) {
        if (err?.code === 'auth/user-disabled') {
          throw err;
        }
      }
    }

    // 2c. Último fallback apenas em `usuarios` (para e-mails salvos com maiúsculas/minúsculas diferentes)
    // Não consulta mais coleções legadas com grafia incorreta ('usarios' / 'usuários') que geravam permission-denied.
    if (!hadDirectReadError && !hadFallbackQueryError) {
      try {
        const snap = await getDocs(collection(db, USUARIOS_COLLECTION));
        if (!snap.empty) {
          for (const docSnap of snap.docs) {
            const raw = docSnap.data() || {};
            if (!matchUserDoc(docSnap.id, raw)) continue;
            await throwIfDisabled(raw);
            if (hasNameInDoc(raw)) {
              return buildProfileFromDoc(raw);
            }
            if (!fallbackDocData) {
              fallbackDocData = raw;
            }
          }
        }
      } catch (err: any) {
        if (err?.code === 'auth/user-disabled') {
          throw err;
        }
        // Contas de parceria normalmente não têm permissão de listar toda a coleção `usuarios`.
      }
    }

    if (fallbackDocData) {
      return buildProfileFromDoc(fallbackDocData);
    }

    // Falha fechada: nunca concede acesso sem perfil confirmado, mas diferencia erro transitório/permissão
    // de uma conta realmente sem cadastro (para evitar falso aviso de "conta desativada").
    await signOut(auth);
    if (hadDirectReadError || hadFallbackQueryError) {
      const unavailableErr: any = new Error(
        'Não foi possível validar suas permissões de acesso no momento. Aguarde alguns instantes e tente fazer login novamente.'
      );
      unavailableErr.code = 'panel/profile-unavailable';
      throw unavailableErr;
    }

    const noAccessErr: any = new Error(
      'Seu acesso ao painel não está cadastrado ou foi removido. Entre em contato com a Vale PcD.'
    );
    noAccessErr.code = 'panel/no-access';
    throw noAccessErr;
  };

  const promise = runResolve().then((resolved) => {
    if (user?.uid) {
      recentPanelProfileCache.set(user.uid, { profile: resolved, fetchedAt: Date.now() });
    }
    return resolved;
  });

  if (user?.uid) {
    inFlightPanelProfilePromises.set(user.uid, promise);
  }

  try {
    return await promise;
  } finally {
    if (user?.uid) {
      inFlightPanelProfilePromises.delete(user.uid);
    }
  }
}

const PANEL_SESSION_STORAGE_KEY = 'multei_panel_session_meta_v1';
export const PANEL_SESSION_MAX_DURATION_MS = 24 * 60 * 60 * 1000; // 24 horas

interface PanelSessionMeta {
  uid: string;
  loginAt: number;
  expiresAt: number;
  profile?: MulteiPanelUserProfile;
}

let isSigningInPanel = false;

function savePanelSessionMeta(
  uid: string,
  loginAt = Date.now(),
  profile?: MulteiPanelUserProfile
): PanelSessionMeta {
  const existing = getRawValidPanelSessionMeta(uid);
  const effectiveLoginAt = existing && existing.uid === uid ? existing.loginAt : loginAt;
  const meta: PanelSessionMeta = {
    uid,
    loginAt: effectiveLoginAt,
    expiresAt: effectiveLoginAt + PANEL_SESSION_MAX_DURATION_MS,
    profile: profile || existing?.profile
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(PANEL_SESSION_STORAGE_KEY, JSON.stringify(meta));
    } catch {}
  }
  return meta;
}

function clearPanelSessionMeta(): void {
  invalidatePanelProfileCache();
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PANEL_SESSION_STORAGE_KEY);
  } catch {}
}

function getRawValidPanelSessionMeta(expectedUid?: string): PanelSessionMeta | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(PANEL_SESSION_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<PanelSessionMeta>;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      (expectedUid && parsed.uid !== expectedUid) ||
      typeof parsed.loginAt !== 'number' ||
      typeof parsed.expiresAt !== 'number' ||
      !Number.isFinite(parsed.loginAt) ||
      !Number.isFinite(parsed.expiresAt)
    ) {
      return null;
    }

    const now = Date.now();
    // Proteção contra adulteração: loginAt não pode estar no futuro e a janela não pode exceder 24h
    if (
      parsed.loginAt <= 0 ||
      parsed.loginAt > now + 60_000 ||
      parsed.expiresAt - parsed.loginAt > PANEL_SESSION_MAX_DURATION_MS ||
      now >= parsed.expiresAt
    ) {
      return null;
    }

    return {
      uid: parsed.uid,
      loginAt: parsed.loginAt,
      expiresAt: parsed.expiresAt,
      profile: parsed.profile
    };
  } catch {
    return null;
  }
}

function getValidPanelSessionMeta(user: User): PanelSessionMeta | null {
  if (typeof window === 'undefined' || !user?.uid) return null;
  const existing = getRawValidPanelSessionMeta(user.uid);
  if (existing) return existing;

  // Se o login acabou de acontecer (`isSigningInPanel`), registra imediatamente a janela de 24h
  if (isSigningInPanel) {
    return savePanelSessionMeta(user.uid, Date.now());
  }

  return null;
}

/**
 * Retorna o tempo restante (em ms) da sessão de 24h.
 * Comportamento Fail-Close: se não for possível ler ou validar a janela de 24 horas,
 * retorna `0` para encerrar a sessão e exigir novo login imediatamente.
 */
export function getPanelSessionRemainingMs(user?: User | null): number {
  if (isFirebaseMockEnabled()) {
    return mockGetPanelSessionRemainingMs(user);
  }
  if (!user) return 0;
  const meta = getValidPanelSessionMeta(user);
  if (!meta) return 0;
  const remaining = meta.expiresAt - Date.now();
  return remaining > 0 ? remaining : 0;
}

export async function refreshCurrentMulteiPanelProfile(): Promise<MulteiPanelUserProfile | null> {
  if (typeof window === 'undefined') return null;
  if (isFirebaseMockEnabled()) {
    return mockRefreshCurrentMulteiPanelProfile();
  }
  try {
    const { auth } = getFirebaseServices();
    if (!auth.currentUser) {
      const cachedMeta = getRawValidPanelSessionMeta();
      return cachedMeta?.profile || null;
    }
    if (getPanelSessionRemainingMs(auth.currentUser) <= 0) {
      clearPanelSessionMeta();
      await signOut(auth);
      return null;
    }
    const profile = await resolveMulteiPanelUserProfile(auth.currentUser, { forceRefresh: true });
    savePanelSessionMeta(auth.currentUser.uid, Date.now(), profile);
    return profile;
  } catch {
    return null;
  }
}

export async function signInMulteiPanel(
  email: string,
  password: string
): Promise<MulteiPanelUserProfile> {
  if (isFirebaseMockEnabled()) {
    return mockSignInMulteiPanel(email, password);
  }
  const { auth } = getFirebaseServices();
  const cleanEmail = (email || '').trim();
  if (!cleanEmail || !password) {
    throw new Error('Preencha o e-mail e a senha.');
  }

  isSigningInPanel = true;
  try {
    try {
      await setPersistence(auth, browserLocalPersistence);
    } catch {}
    clearPanelSessionMeta();
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const loginAt = Date.now();
    savePanelSessionMeta(cred.user.uid, loginAt);
    try {
      const profile = await resolveMulteiPanelUserProfile(cred.user);
      savePanelSessionMeta(cred.user.uid, loginAt, profile);
      return profile;
    } catch (profileErr) {
      clearPanelSessionMeta();
      throw profileErr;
    }
  } finally {
    isSigningInPanel = false;
  }
}

export async function signOutMulteiPanel(): Promise<void> {
  clearPanelSessionMeta();
  if (isFirebaseMockEnabled()) {
    await mockSignOutMulteiPanel();
    return;
  }
  const { auth } = getFirebaseServices();
  await signOut(auth);
}

export function subscribeToMulteiPanelAuth(
  onChange: (profile: MulteiPanelUserProfile | null) => void,
  onSessionExpired?: () => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  if (isFirebaseMockEnabled()) {
    return mockSubscribeToMulteiPanelAuth(onChange, onSessionExpired);
  }
  try {
    const { auth } = getFirebaseServices();
    let expiryTimeout: ReturnType<typeof setTimeout> | null = null;
    let checkInterval: ReturnType<typeof setInterval> | null = null;

    const clearTimers = () => {
      if (expiryTimeout) {
        clearTimeout(expiryTimeout);
        expiryTimeout = null;
      }
      if (checkInterval) {
        clearInterval(checkInterval);
        checkInterval = null;
      }
    };

    const expireSessionNow = async () => {
      clearTimers();
      clearPanelSessionMeta();
      try {
        await signOut(auth);
      } catch {}
      onSessionExpired?.();
      onChange(null);
    };

    const verifyActiveSession = () => {
      const current = auth.currentUser;
      if (!current) {
        const rawMeta = localStorage.getItem(PANEL_SESSION_STORAGE_KEY);
        if (rawMeta && !getRawValidPanelSessionMeta()) {
          void expireSessionNow();
        }
        return;
      }
      if (getPanelSessionRemainingMs(current) <= 0) {
        void expireSessionNow();
      }
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      verifyActiveSession();
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    let hasResolvedInitialAuth = false;
    const notifyAuthChange = (profile: MulteiPanelUserProfile | null) => {
      hasResolvedInitialAuth = true;
      onChange(profile);
    };

    // Restaura imediatamente a sessão válida (< 24h) ao navegar (Voltar/Avançar) enquanto o Firebase Auth inicializa
    const initialValidMeta = getRawValidPanelSessionMeta();
    if (initialValidMeta?.profile) {
      const initialRemaining = initialValidMeta.expiresAt - Date.now();
      if (initialRemaining > 0) {
        expiryTimeout = setTimeout(() => {
          void expireSessionNow();
        }, initialRemaining);
        checkInterval = setInterval(verifyActiveSession, 60_000);
        notifyAuthChange(initialValidMeta.profile);
      }
    }

    const authFallbackTimer = setTimeout(() => {
      if (!hasResolvedInitialAuth) {
        const validMeta = getRawValidPanelSessionMeta();
        notifyAuthChange(validMeta?.profile || null);
      }
    }, 2500);

    const unsubscribeFirebase = onAuthStateChanged(auth, async (user) => {
      clearTimeout(authFallbackTimer);
      clearTimers();
      if (!user) {
        // Se existe uma sessão válida de 24h recém-autenticada no localStorage, mantém até expirar ou logout explícito
        const validMeta = getRawValidPanelSessionMeta();
        if (validMeta?.profile) {
          const rem = validMeta.expiresAt - Date.now();
          if (rem > 0) {
            expiryTimeout = setTimeout(() => {
              void expireSessionNow();
            }, rem);
            checkInterval = setInterval(verifyActiveSession, 60_000);
            notifyAuthChange(validMeta.profile);
            return;
          }
        }
        clearPanelSessionMeta();
        notifyAuthChange(null);
        return;
      }

      // Caso o usuário já esteja autenticado no Firebase Auth mas a chave local ainda não exista, inicializa a janela de 24h
      if (!getRawValidPanelSessionMeta(user.uid)) {
        savePanelSessionMeta(user.uid, Date.now());
      }

      const remainingMs = getPanelSessionRemainingMs(user);
      if (remainingMs <= 0) {
        await expireSessionNow();
        return;
      }

      expiryTimeout = setTimeout(() => {
        void expireSessionNow();
      }, remainingMs);

      checkInterval = setInterval(verifyActiveSession, 60_000);

      const cachedMeta = getRawValidPanelSessionMeta(user.uid);
      if (cachedMeta?.profile && !hasResolvedInitialAuth) {
        notifyAuthChange(cachedMeta.profile);
      }

      try {
        const profile = await resolveMulteiPanelUserProfile(user);
        savePanelSessionMeta(user.uid, Date.now(), profile);
        notifyAuthChange(profile);
      } catch (err: any) {
        const errCode = String(err?.code || '').toLowerCase();
        if (errCode === 'auth/user-disabled' || errCode === 'panel/no-access') {
          clearPanelSessionMeta();
          notifyAuthChange(null);
        } else {
          notifyAuthChange(cachedMeta?.profile || null);
        }
      }
    });

    return () => {
      clearTimeout(authFallbackTimer);
      clearTimers();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      unsubscribeFirebase();
    };
  } catch {
    onChange(null);
    return () => {};
  }
}

/**
 * Lista todos os usuários cadastrados na coleção `usuarios` para a aba de Gestão de Usuários.
 */
export async function fetchPanelUsersFromFirebase(): Promise<MulteiPanelManagedUser[]> {
  if (isFirebaseMockEnabled()) {
    return mockFetchPanelUsersFromFirebase();
  }
  const { db } = getFirebaseServices();
  const colRef = collection(db, USUARIOS_COLLECTION);
  const snap = await getDocs(colRef);

  const normalizeDocFields = (rawDoc: Record<string, any>): Record<string, any> => {
    const out: Record<string, any> = { ...rawDoc };
    for (const [k, v] of Object.entries(rawDoc || {})) {
      out[k.trim().toLowerCase()] = v;
    }
    return out;
  };

  const users: MulteiPanelManagedUser[] = snap.docs.map((docSnap) => {
    const raw = docSnap.data() || {};
    const d = normalizeDocFields(raw);
    const rawRole = String(d.role || d.tipo || d.cargo || d.perfil || 'admin').trim().toLowerCase();
    const role: 'admin' | 'parceria' | 'parceria_estabelecimento' =
      rawRole === 'parceria_estabelecimento' || rawRole === 'estabelecimento'
        ? 'parceria_estabelecimento'
        : rawRole === 'parceria' || rawRole === 'parceiro'
          ? 'parceria'
          : 'admin';
    const nome = String(d.nome ?? d.name ?? d.primeiro_nome ?? '').trim();
    const sobrenome = String(d.sobrenome ?? d.lastname ?? d.ultimo_nome ?? '').trim();
    const email = String(d.email ?? d['e-mail'] ?? '').trim().toLowerCase();
    const nomeCompleto = [nome, sobrenome].filter(Boolean).join(' ').trim() || nome || email || docSnap.id;
    const cidade = String(d.cidade ?? '').trim();
    const rawEstado = String(d.estado ?? '').trim();
    const estado = (normalizeState(rawEstado) || rawEstado).toUpperCase();
    const ativo = !(d.ativo === false || String(d.ativo).trim().toLowerCase() === 'false');
    const estabelecimentoId = String(d.estabelecimentoid ?? raw.estabelecimentoId ?? '').trim() || undefined;
    const estabelecimentoNome =
      String(d.estabelecimentonome ?? raw.estabelecimentoNome ?? '').trim() || undefined;

    return {
      id: docSnap.id,
      uid: String(d.uid || docSnap.id).trim(),
      role,
      nome,
      sobrenome,
      nomeCompleto,
      email,
      cidade,
      estado,
      estabelecimentoId,
      estabelecimentoNome,
      ativo,
      createdAt: d.createdat || d.criado_em || undefined,
      updatedAt: d.updatedat || d.atualizado_em || undefined
    };
  });

  users.sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR'));
  return users;
}

export interface CreatePanelUserPayload {
  role: 'admin' | 'parceria' | 'parceria_estabelecimento';
  nome: string;
  sobrenome: string;
  email: string;
  /**
   * Opcional (compatibilidade). Quando ausente/vazia, gera uma senha aleatória forte que nunca é exibida
   * e envia o e-mail de definição de senha (convite).
   */
  senha?: string;
  cidade: string;
  estado: string;
  estabelecimentoId?: string;
  estabelecimentoNome?: string;
  ativo?: boolean;
  /** Força (ou suprime) o envio do convite. Padrão: envia apenas quando `senha` não foi informada. */
  sendInvite?: boolean;
}

export type CreatePanelUserResult = MulteiPanelManagedUser & {
  /** `true` quando o e-mail de definição de senha (convite) foi enviado com sucesso. */
  inviteSent: boolean;
};

export interface UpdatePanelUserPayload {
  role: 'admin' | 'parceria' | 'parceria_estabelecimento';
  nome: string;
  sobrenome: string;
  email: string;
  cidade: string;
  estado: string;
  estabelecimentoId?: string;
  estabelecimentoNome?: string;
  ativo: boolean;
}

const GENERATED_PASSWORD_LENGTH = 32;
const GENERATED_PASSWORD_ALPHABET =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+?';

/**
 * Gera uma senha aleatória forte com `crypto.getRandomValues` (amostragem por rejeição, sem viés de módulo).
 * A senha nunca é exibida nem persistida: a pessoa define a sua pelo e-mail de convite.
 */
// Política de senha do Firebase Auth (Console): maiúscula, minúscula, número e caractere especial
const PASSWORD_POLICY_CHECKS: RegExp[] = [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/];
const meetsPanelPasswordPolicy = (value: string): boolean =>
  value.length >= 6 && PASSWORD_POLICY_CHECKS.every((re) => re.test(value));

export function generateStrongRandomPassword(length = GENERATED_PASSWORD_LENGTH): string {
  // Repete até atender à política (com 32 caracteres isso ocorre quase sempre na 1ª tentativa)
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = generateRandomPasswordCandidate(length);
    if (meetsPanelPasswordPolicy(candidate)) return candidate;
  }
  throw new Error('Não foi possível gerar uma senha temporária segura.');
}

function generateRandomPasswordCandidate(length: number): string {
  const cryptoObj: Crypto | undefined = (globalThis as any).crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Gerador seguro de números aleatórios indisponível.');
  }
  const alphabet = GENERATED_PASSWORD_ALPHABET;
  const max = Math.floor(256 / alphabet.length) * alphabet.length;
  const out: string[] = [];
  const buf = new Uint8Array(Math.max(64, length * 2));
  while (out.length < length) {
    cryptoObj.getRandomValues(buf);
    for (let i = 0; i < buf.length && out.length < length; i++) {
      const v = buf[i]!;
      if (v < max) out.push(alphabet[v % alphabet.length]!);
    }
  }
  return out.join('');
}

/**
 * Cria um novo usuário no Firebase Authentication usando uma instância secundária isolada
 * (para não desconectar o administrador logado) e grava os metadados na coleção `usuarios`
 * SEM salvar a senha no Firestore.
 * Fluxo de convite: sem `senha`, gera uma senha aleatória forte e envia o e-mail de definição de senha.
 */
export async function createPanelUserInFirebase(
  payload: CreatePanelUserPayload
): Promise<CreatePanelUserResult> {
  if (isFirebaseMockEnabled()) {
    return mockCreatePanelUserInFirebase(payload);
  }
  const { db, auth } = getFirebaseServices();

  const cleanRole: 'admin' | 'parceria' | 'parceria_estabelecimento' =
    payload.role === 'parceria_estabelecimento'
      ? 'parceria_estabelecimento'
      : payload.role === 'parceria'
        ? 'parceria'
        : 'admin';
  const cleanNome = (payload.nome || '').trim();
  const cleanSobrenome = (payload.sobrenome || '').trim();
  const cleanEmail = (payload.email || '').trim().toLowerCase();
  const providedPassword = payload.senha || '';
  const cleanEstId =
    cleanRole === 'parceria_estabelecimento' ? String(payload.estabelecimentoId || '').trim() : '';
  const cleanEstNome =
    cleanRole === 'parceria_estabelecimento' ? String(payload.estabelecimentoNome || '').trim() : '';
  const cleanCidade = (payload.cidade || '').trim();
  const rawEstado = (payload.estado || '').trim();
  const cleanEstado = (normalizeState(rawEstado) || rawEstado).toUpperCase();
  const isAtivo = payload.ativo !== false;
  const shouldSendInvite = payload.sendInvite ?? !providedPassword;

  if (!cleanNome) {
    throw new Error('Informe o nome do usuário.');
  }
  if (!cleanSobrenome) {
    throw new Error('Informe o sobrenome do usuário.');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  if (providedPassword && !meetsPanelPasswordPolicy(providedPassword)) {
    throw new Error(
      'A senha deve ter pelo menos 6 caracteres, com letra maiúscula, letra minúscula, número e caractere especial.'
    );
  }
  if (cleanRole === 'parceria_estabelecimento' && !cleanEstId) {
    throw new Error('Selecione o estabelecimento parceiro vinculado.');
  }
  if (cleanRole === 'parceria' && !cleanCidade) {
    throw new Error('Informe a cidade do usuário.');
  }
  if (cleanRole === 'parceria' && (!cleanEstado || cleanEstado.length !== 2)) {
    throw new Error('Informe a UF (estado com 2 letras, ex: SP).');
  }
  if (cleanEstado && cleanEstado.length !== 2) {
    throw new Error('A UF deve conter 2 letras (ex: SP).');
  }
  const rawPassword = providedPassword || generateStrongRandomPassword();

  // Usa um App Firebase secundário com persistência em memória para criar o usuário no Firebase Auth
  // sem alterar a sessão do administrador autenticado no app principal.
  const primaryApp = getApp();
  const secondaryAppName = 'MulteiAdminUserCreator';
  const existingSecondary = getApps().find((a) => a.name === secondaryAppName);
  const secondaryApp = existingSecondary || initializeApp(primaryApp.options, secondaryAppName);
  const secondaryAuth = getAuth(secondaryApp);

  await setPersistence(secondaryAuth, inMemoryPersistence);

  const userCredential = await createUserWithEmailAndPassword(
    secondaryAuth,
    cleanEmail,
    rawPassword
  );
  const createdUid = userCredential.user.uid;
  const displayName = `${cleanNome} ${cleanSobrenome}`.trim();

  try {
    await updateProfile(userCredential.user, { displayName });
  } catch {
    // Falha não-crítica ao atualizar displayName no Auth
  }

  await signOut(secondaryAuth);

  const nowIso = new Date().toISOString();
  // IMPORTANTE: A senha NUNCA é salva no documento do Firestore.
  const firestoreDocData = {
    uid: createdUid,
    role: cleanRole,
    nome: cleanNome,
    sobrenome: cleanSobrenome,
    email: cleanEmail,
    cidade: cleanCidade,
    estado: cleanEstado,
    estabelecimentoId: cleanEstId || '',
    estabelecimentoNome: cleanEstNome || '',
    ativo: isAtivo,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  await setDoc(doc(db, USUARIOS_COLLECTION, createdUid), firestoreDocData, { merge: true });

  // Convite: e-mail oficial do Firebase Auth para a pessoa definir a própria senha no primeiro acesso.
  let inviteSent = false;
  if (shouldSendInvite) {
    try {
      await sendPanelAuthEmailInPortuguese(auth, cleanEmail);
      inviteSent = true;
    } catch (inviteErr: any) {
      console.warn('[firebaseService] Falha ao enviar convite de definição de senha.', inviteErr?.code || '');
    }
  }

  return {
    id: createdUid,
    uid: createdUid,
    role: cleanRole,
    nome: cleanNome,
    sobrenome: cleanSobrenome,
    nomeCompleto: displayName,
    email: cleanEmail,
    cidade: cleanCidade,
    estado: cleanEstado,
    estabelecimentoId: cleanEstId || undefined,
    estabelecimentoNome: cleanEstNome || undefined,
    ativo: isAtivo,
    createdAt: nowIso,
    updatedAt: nowIso,
    inviteSent
  };
}

/**
 * Atualiza os dados cadastrais de um usuário na coleção `usuarios` (sem armazenar senha).
 */
export async function updatePanelUserInFirebase(
  docId: string,
  payload: UpdatePanelUserPayload
): Promise<void> {
  if (isFirebaseMockEnabled()) {
    return mockUpdatePanelUserInFirebase(docId, payload);
  }
  const { db } = getFirebaseServices();
  if (!docId) {
    throw new Error('ID do usuário inválido.');
  }

  const cleanRole: 'admin' | 'parceria' | 'parceria_estabelecimento' =
    payload.role === 'parceria_estabelecimento'
      ? 'parceria_estabelecimento'
      : payload.role === 'parceria'
        ? 'parceria'
        : 'admin';
  const cleanNome = (payload.nome || '').trim();
  const cleanSobrenome = (payload.sobrenome || '').trim();
  const cleanEmail = (payload.email || '').trim().toLowerCase();
  const cleanEstId =
    cleanRole === 'parceria_estabelecimento' ? String(payload.estabelecimentoId || '').trim() : '';
  const cleanEstNome =
    cleanRole === 'parceria_estabelecimento' ? String(payload.estabelecimentoNome || '').trim() : '';
  const cleanCidade = (payload.cidade || '').trim();
  const rawEstado = (payload.estado || '').trim();
  const cleanEstado = (normalizeState(rawEstado) || rawEstado).toUpperCase();

  if (!cleanNome) {
    throw new Error('Informe o nome do usuário.');
  }
  if (!cleanSobrenome) {
    throw new Error('Informe o sobrenome do usuário.');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  if (cleanRole === 'parceria_estabelecimento' && !cleanEstId) {
    throw new Error('Selecione o estabelecimento parceiro vinculado.');
  }
  if (cleanRole === 'parceria' && !cleanCidade) {
    throw new Error('Informe a cidade do usuário.');
  }
  if (cleanRole === 'parceria' && (!cleanEstado || cleanEstado.length !== 2)) {
    throw new Error('Informe a UF (estado com 2 letras, ex: SP).');
  }
  if (cleanEstado && cleanEstado.length !== 2) {
    throw new Error('A UF deve conter 2 letras (ex: SP).');
  }

  const nowIso = new Date().toISOString();
  await setDoc(
    doc(db, USUARIOS_COLLECTION, docId),
    {
      role: cleanRole,
      nome: cleanNome,
      sobrenome: cleanSobrenome,
      email: cleanEmail,
      cidade: cleanCidade,
      estado: cleanEstado,
      estabelecimentoId: cleanEstId || '',
      estabelecimentoNome: cleanEstNome || '',
      ativo: Boolean(payload.ativo),
      updatedAt: nowIso
    },
    { merge: true }
  );
  invalidatePanelProfileCache(docId);
}

/**
 * Ativa ou desativa um usuário na coleção `usuarios`.
 */
export async function togglePanelUserActiveInFirebase(
  docId: string,
  ativo: boolean
): Promise<void> {
  if (isFirebaseMockEnabled()) {
    return mockTogglePanelUserActiveInFirebase(docId, ativo);
  }
  const { db } = getFirebaseServices();
  if (!docId) {
    throw new Error('ID do usuário inválido.');
  }
  await setDoc(
    doc(db, USUARIOS_COLLECTION, docId),
    {
      ativo: Boolean(ativo),
      updatedAt: new Date().toISOString()
    },
    { merge: true }
  );
  invalidatePanelProfileCache(docId);
}

/**
 * Exclui o registro do usuário na coleção `usuarios`.
 */
export async function deletePanelUserFromFirebase(docId: string): Promise<void> {
  if (isFirebaseMockEnabled()) {
    return mockDeletePanelUserFromFirebase(docId);
  }
  const { db } = getFirebaseServices();
  if (!docId) {
    throw new Error('ID do usuário inválido.');
  }
  await deleteDoc(doc(db, USUARIOS_COLLECTION, docId));
  invalidatePanelProfileCache(docId);
}

/**
 * Envia e-mail oficial do Firebase Authentication para redefinição de senha do usuário.
 */
export async function sendPanelUserPasswordReset(email: string): Promise<void> {
  if (isFirebaseMockEnabled()) {
    return mockSendPanelUserPasswordReset(email);
  }
  const { auth } = getFirebaseServices();
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('E-mail inválido para redefinição de senha.');
  }
  await sendPanelAuthEmailInPortuguese(auth, cleanEmail);
}

const PANEL_RESET_RATE_LIMIT_STORAGE_KEY = 'multei_panel_reset_log_v1';
export const PANEL_RESET_COOLDOWN_MS = 60_000;

function hashEmailForRateLimit(email: string): string {
  // FNV-1a 32 bits: evita guardar o e-mail em texto puro no sessionStorage
  let h = 0x811c9dc5;
  for (let i = 0; i < email.length; i++) {
    h ^= email.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

function readPanelResetLog(now: number): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(sessionStorage.getItem(PANEL_RESET_RATE_LIMIT_STORAGE_KEY) || '{}');
    const out: Record<string, number> = {};
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'number' && now - v < PANEL_RESET_COOLDOWN_MS) out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Envia o e-mail de definição/redefinição de senha do Firebase Auth sempre em português (Brasil),
 * independentemente do idioma padrão configurado no Console. O idioma anterior é restaurado depois.
 */
async function sendPanelAuthEmailInPortuguese(auth: Auth, email: string): Promise<void> {
  const previousLanguage = auth.languageCode;
  auth.languageCode = 'pt-BR';
  try {
    await sendPasswordResetEmail(auth, email);
  } finally {
    auth.languageCode = previousLanguage;
  }
}

/**
 * "Esqueci minha senha" do login do painel (público). Usa `sendPasswordResetEmail` e SEMPRE resolve
 * sem revelar se a conta existe (erros como `auth/user-not-found` são ignorados).
 * Limite client-side: 1 pedido a cada 60 s por e-mail (sessionStorage).
 * TODO(security): o limite é apenas client-side; o Firebase Auth aplica sua própria cota no servidor.
 * Recomenda-se habilitar a "proteção contra enumeração de e-mail" no Firebase Auth.
 */
export async function requestPanelPasswordReset(
  email: string
): Promise<{ throttled: boolean; retryInSeconds: number; invalidEmail: boolean }> {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { throttled: false, retryInSeconds: 0, invalidEmail: true };
  }

  const now = Date.now();
  const key = hashEmailForRateLimit(cleanEmail);
  const log = readPanelResetLog(now);
  const last = log[key];
  if (typeof last === 'number') {
    const retryInSeconds = Math.max(1, Math.ceil((PANEL_RESET_COOLDOWN_MS - (now - last)) / 1000));
    return { throttled: true, retryInSeconds, invalidEmail: false };
  }
  log[key] = now;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(PANEL_RESET_RATE_LIMIT_STORAGE_KEY, JSON.stringify(log));
    } catch {}
  }

  if (isFirebaseMockEnabled()) {
    await mockRequestPanelPasswordReset(cleanEmail);
    return { throttled: false, retryInSeconds: 0, invalidEmail: false };
  }

  try {
    const { auth } = getFirebaseServices();
    await sendPanelAuthEmailInPortuguese(auth, cleanEmail);
  } catch (err: any) {
    // Não revela existência da conta: apenas registra o código (sem o e-mail) para diagnóstico
    console.warn('[firebaseService] Pedido de redefinição de senha não concluído.', err?.code || '');
  }
  return { throttled: false, retryInSeconds: 0, invalidEmail: false };
}

/**
 * Busca todas as ocorrências reportadas na coleção `reportadas` (e sincroniza eventuais
 * ocorrências com `possivel_duplicidade: true` da coleção `ocorrencias`), consolidando múltiplos reports
 * da mesma `ocorrenciaId` para exibir o histórico completo, selo de 2ª/3ª vez reportada e opções de duplicidade.
 */
export async function fetchReportedIncidentsForPanel(): Promise<ReportedIncidentPanelItem[]> {
  if (isFirebaseMockEnabled()) {
    return mockFetchReportedIncidentsForPanel();
  }
  const { db } = getFirebaseServices();
  const reportadasCol = collection(db, REPORTADAS_COLLECTION);
  const dupQuery = query(
    collection(db, OCORRENCIAS_COLLECTION),
    where('possivel_duplicidade', '==', true)
  );
  const credQuery = query(
    collection(db, OCORRENCIAS_COLLECTION),
    where('possivel_credencial', '==', true)
  );
  const [snap, dupOcorrenciasSnap, credOcorrenciasSnap] = await Promise.all([
    getDocs(reportadasCol),
    getDocs(dupQuery).catch(() => null),
    getDocs(credQuery).catch(() => null)
  ]);

  const groupedByOcorrencia = new Map<string, ReportedIncidentPanelItem>();

  const parseResultadoRevisao = (raw: unknown): ReportReviewDecision | '' => {
    if (
      raw === 'procedente' ||
      raw === 'improcedente' ||
      raw === 'nao_duplicidade' ||
      raw === 'indefinido' ||
      raw === 'duplicidade'
    ) {
      return raw;
    }
    return '';
  };

  snap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const ocorrenciaId = String(d.ocorrenciaId || docSnap.id).trim();
    if (!ocorrenciaId) return;

    const rawHistory: ReportHistoryEntry[] = Array.isArray(d.historico_reports)
      ? d.historico_reports.map((h: any) => ({
          motivo: String(h?.motivo || ''),
          data: String(h?.data || d.data_report || d.data || ''),
          apos_revisao: Boolean(h?.apos_revisao)
        }))
      : [
          {
            motivo: String(d.motivo_report || d.motivo_denuncia || 'Sem motivo informado'),
            data: String(d.data_report || d.data || new Date().toISOString())
          }
        ];

    const dataReport = String(d.data_report || d.data || new Date().toISOString());
    const ultimaDataReport = String(d.ultima_data_report || dataReport);
    let isRevisada =
      d.revisada === true ||
      String(d.revisada).toLowerCase() === 'true' ||
      d.status_revisao === 'revisada';

    let resultadoRevisao = parseResultadoRevisao(d.resultado_revisao);

    // Se a ocorrência teve a triagem automática marcada como "nao_duplicidade" e depois recebeu
    // uma nova solicitação de revisão da comunidade (2ª solicitação), limpa a pill de "nao_duplicidade"
    // e coloca a nova solicitação como pendente no fluxo principal.
    const dataRevisaoMs = d.data_revisao ? new Date(String(d.data_revisao)).getTime() : 0;
    const ultimaDataReportMs = new Date(ultimaDataReport).getTime() || 0;
    if (
      isRevisada &&
      resultadoRevisao === 'nao_duplicidade' &&
      rawHistory.length > 1 &&
      (!dataRevisaoMs || ultimaDataReportMs > dataRevisaoMs + 500)
    ) {
      isRevisada = false;
      resultadoRevisao = '';
    }

    const isPossivelDuplicidade = Boolean(
      resultadoRevisao !== 'nao_duplicidade' &&
        resultadoRevisao !== 'duplicidade' &&
        resultadoRevisao !== 'procedente' &&
        resultadoRevisao !== 'improcedente' &&
        (d.possivel_duplicidade === true ||
          String(d.possivel_duplicidade).toLowerCase() === 'true' ||
          String(d.rotulo_duplicidade || '').toLowerCase().includes('duplicidade'))
    );
    const duplicidadeDeId =
      resultadoRevisao === 'nao_duplicidade' || resultadoRevisao === 'improcedente'
        ? ''
        : d.duplicidade_de_id
          ? String(d.duplicidade_de_id).trim()
          : '';
    const isOrigemDuplicidade = Boolean(
      isPossivelDuplicidade || resultadoRevisao === 'indefinido'
    );
    const rotuloDuplicidade = isPossivelDuplicidade
      ? String(d.rotulo_duplicidade || 'Possível duplicidade').trim()
      : '';

    const existing = groupedByOcorrencia.get(ocorrenciaId);
    const docFotoUrl = String(d.fotoUrl || d.foto || d.image || '');
    const docFotoUrl2 = d.fotoUrl2
      ? String(d.fotoUrl2).trim()
      : Array.isArray(d.fotosUrls) && d.fotosUrls.length > 1
        ? String(d.fotosUrls[1] || '').trim()
        : '';
    const docFotosUrls = [docFotoUrl, docFotoUrl2].filter(Boolean);

    if (!existing) {
      const totalReports = Math.max(Number(d.total_reports || 1), rawHistory.length);
      groupedByOcorrencia.set(ocorrenciaId, {
        id: docSnap.id,
        ocorrenciaId,
        data: String(d.data || dataReport),
        data_report: dataReport,
        ultima_data_report: ultimaDataReport,
        latitude: Number(d.latitude ?? d.lat ?? 0),
        longitude: Number(d.longitude ?? d.lng ?? d.lon ?? 0),
        geohash: String(d.geohash || ''),
        fotoUrl: docFotoUrl,
        fotoUrl2: docFotoUrl2,
        fotosUrls: docFotosUrls,
        natureza: String(d.natureza || 'infracao_veicular'),
        descricao: String(d.descricao || ''),
        rua: String(d.rua || ''),
        bairro: String(d.bairro || ''),
        cidade: String(d.cidade || ''),
        estado: String(d.estado || ''),
        endereco_corrigido_em: d.endereco_corrigido_em ? String(d.endereco_corrigido_em) : undefined,
        classificacao: String(d.classificacao || ''),
        verificacao: normalizeVerificacao(d.verificacao ?? d.verification),
        ativo: Boolean(d.ativo === true || String(d.ativo).toLowerCase() === 'true'),
        motivo_denuncia: String(d.motivo_denuncia || d.motivo_report || ''),
        motivo_report: String(d.motivo_report || d.motivo_denuncia || ''),
        em_revisao_denuncia: !isRevisada && isIncidentUnderReportReview(d),
        data_revisao_denuncia: d.data_revisao_denuncia ? String(d.data_revisao_denuncia) : undefined,
        total_reports: totalReports,
        outras_revisoes_solicitadas: Boolean(d.outras_revisoes_solicitadas || totalReports > 1),
        historico_reports: rawHistory,
        revisada: isRevisada,
        resultado_revisao: resultadoRevisao,
        data_revisao: d.data_revisao ? String(d.data_revisao) : undefined,
        revisado_por: d.revisado_por ? String(d.revisado_por) : undefined,
        observacao_admin: d.observacao_admin ? String(d.observacao_admin) : undefined,
        legacyDocIds: [docSnap.id],
        possivel_duplicidade: isPossivelDuplicidade,
        origem_duplicidade: isOrigemDuplicidade,
        duplicidade_de_id: duplicidadeDeId,
        rotulo_duplicidade: rotuloDuplicidade
      });
    } else {
      // Mescla caso existam documentos antigos separados para a mesma ocorrenciaId
      const mergedHistory = [...existing.historico_reports];
      for (const h of rawHistory) {
        const isDup = mergedHistory.some(
          (item) => item.motivo === h.motivo && item.data === h.data
        );
        if (!isDup) {
          mergedHistory.push(h);
        }
      }
      mergedHistory.sort((a, b) => (new Date(a.data).getTime() || 0) - (new Date(b.data).getTime() || 0));

      const mergedTotal = Math.max(
        existing.total_reports,
        Number(d.total_reports || 1),
        mergedHistory.length
      );

      const isCanonicalId = docSnap.id === ocorrenciaId;
      existing.id = isCanonicalId ? docSnap.id : existing.id;
      existing.total_reports = mergedTotal;
      existing.outras_revisoes_solicitadas = mergedTotal > 1;
      existing.historico_reports = mergedHistory;
      if (!existing.descricao && d.descricao) {
        existing.descricao = String(d.descricao);
      }
      if ((!existing.natureza || existing.natureza === 'infracao_veicular') && d.natureza === 'urbana') {
        existing.natureza = 'urbana';
      }
      if (!existing.fotoUrl && docFotoUrl) {
        existing.fotoUrl = docFotoUrl;
      }
      if (!existing.fotoUrl2 && docFotoUrl2) {
        existing.fotoUrl2 = docFotoUrl2;
      }
      existing.fotosUrls = [existing.fotoUrl, existing.fotoUrl2 || ''].filter(Boolean);
      if (!existing.rua && d.rua) existing.rua = String(d.rua);
      if (!existing.bairro && d.bairro) existing.bairro = String(d.bairro);
      if (!existing.cidade && d.cidade) existing.cidade = String(d.cidade);
      if (!existing.estado && d.estado) existing.estado = String(d.estado);
      if (isPossivelDuplicidade) {
        existing.possivel_duplicidade = true;
        existing.duplicidade_de_id = duplicidadeDeId || existing.duplicidade_de_id;
        existing.rotulo_duplicidade = rotuloDuplicidade || existing.rotulo_duplicidade || 'Possível duplicidade';
      }
      if (isOrigemDuplicidade) {
        existing.origem_duplicidade = true;
      }
      if (new Date(ultimaDataReport).getTime() > new Date(existing.ultima_data_report).getTime()) {
        existing.ultima_data_report = ultimaDataReport;
        existing.motivo_report = String(d.motivo_report || d.motivo_denuncia || existing.motivo_report);
        existing.motivo_denuncia = existing.motivo_report;
      }
      if (isRevisada) {
        existing.revisada = true;
        existing.resultado_revisao = resultadoRevisao || existing.resultado_revisao;
        existing.data_revisao = d.data_revisao ? String(d.data_revisao) : existing.data_revisao;
        existing.revisado_por = d.revisado_por ? String(d.revisado_por) : existing.revisado_por;
        existing.observacao_admin = d.observacao_admin
          ? String(d.observacao_admin)
          : existing.observacao_admin;
      }
      if (!isRevisada && isIncidentUnderReportReview(d)) {
        existing.em_revisao_denuncia = true;
      }
      existing.legacyDocIds = Array.from(new Set([...(existing.legacyDocIds || []), docSnap.id]));
    }
  });

  // Garante que qualquer ocorrência com `possivel_duplicidade: true` em `ocorrencias` apareça em `reportadas`
  if (dupOcorrenciasSnap && !dupOcorrenciasSnap.empty) {
    dupOcorrenciasSnap.forEach((docSnap) => {
      const ocorrenciaId = docSnap.id;
      if (groupedByOcorrencia.has(ocorrenciaId)) return;
      const d = docSnap.data() || {};
      const dataIso = String(d.data || new Date().toISOString());
      const defaultReason =
        'Possível duplicidade detectada pelo sistema (registro nos últimos 2 min num raio de 10m com o mesmo veículo sob outro ângulo).';
      const isRevisada = Boolean(d.revisada_admin === true);
      const resultadoRevisao = parseResultadoRevisao(d.resultado_revisao);
      const isAtivo =
        d.ativo !== undefined && d.ativo !== ''
          ? d.ativo === true || String(d.ativo).toLowerCase() === 'true'
          : true;
      const dupFoto1 = String(d.fotoUrl || d.foto || d.image || '');
      const dupFoto2 = d.fotoUrl2 ? String(d.fotoUrl2).trim() : '';

      groupedByOcorrencia.set(ocorrenciaId, {
        id: ocorrenciaId,
        ocorrenciaId,
        data: dataIso,
        data_report: dataIso,
        ultima_data_report: dataIso,
        latitude: Number(d.latitude ?? d.lat ?? 0),
        longitude: Number(d.longitude ?? d.lng ?? d.lon ?? 0),
        geohash: String(d.geohash || ''),
        fotoUrl: dupFoto1,
        fotoUrl2: dupFoto2,
        fotosUrls: [dupFoto1, dupFoto2].filter(Boolean),
        natureza: String(d.natureza || 'infracao_veicular'),
        descricao: String(d.descricao || ''),
        rua: String(d.rua || ''),
        bairro: String(d.bairro || ''),
        cidade: String(d.cidade || ''),
        estado: String(d.estado || ''),
        endereco_corrigido_em: d.endereco_corrigido_em ? String(d.endereco_corrigido_em) : undefined,
        classificacao: String(d.classificacao || ''),
        verificacao: normalizeVerificacao(d.verificacao ?? d.verification),
        ativo: isAtivo,
        motivo_denuncia: String(d.motivo_denuncia || defaultReason),
        motivo_report: String(d.motivo_denuncia || defaultReason),
        total_reports: 1,
        outras_revisoes_solicitadas: false,
        historico_reports: [
          {
            motivo: String(d.motivo_denuncia || defaultReason),
            data: dataIso
          }
        ],
        revisada: isRevisada,
        resultado_revisao: resultadoRevisao,
        data_revisao: d.data_revisao ? String(d.data_revisao) : undefined,
        legacyDocIds: [ocorrenciaId],
        possivel_duplicidade: true,
        origem_duplicidade: true,
        duplicidade_de_id: d.duplicidade_de_id ? String(d.duplicidade_de_id).trim() : '',
        rotulo_duplicidade: String(d.rotulo_duplicidade || 'Possível duplicidade').trim()
      });
    });
  }

  // Garante que qualquer ocorrência com `possivel_credencial: true` em `ocorrencias` apareça em `reportadas`
  if (credOcorrenciasSnap && !credOcorrenciasSnap.empty) {
    credOcorrenciasSnap.forEach((docSnap) => {
      const ocorrenciaId = docSnap.id;
      if (groupedByOcorrencia.has(ocorrenciaId)) return;
      const d = docSnap.data() || {};
      const dataIso = String(d.data || new Date().toISOString());
      const defaultReason = 'possível credencial a vista';
      const isRevisada = Boolean(d.revisada_admin === true);
      const resultadoRevisao = parseResultadoRevisao(d.resultado_revisao);
      const isAtivo =
        d.ativo !== undefined && d.ativo !== ''
          ? d.ativo === true || String(d.ativo).toLowerCase() === 'true'
          : false;
      const credFoto1 = String(d.fotoUrl || d.foto || d.image || '');
      const credFoto2 = d.fotoUrl2 ? String(d.fotoUrl2).trim() : '';

      groupedByOcorrencia.set(ocorrenciaId, {
        id: ocorrenciaId,
        ocorrenciaId,
        data: dataIso,
        data_report: dataIso,
        ultima_data_report: dataIso,
        latitude: Number(d.latitude ?? d.lat ?? 0),
        longitude: Number(d.longitude ?? d.lng ?? d.lon ?? 0),
        geohash: String(d.geohash || ''),
        fotoUrl: credFoto1,
        fotoUrl2: credFoto2,
        fotosUrls: [credFoto1, credFoto2].filter(Boolean),
        natureza: String(d.natureza || 'infracao_veicular'),
        descricao: String(d.descricao || ''),
        rua: String(d.rua || ''),
        bairro: String(d.bairro || ''),
        cidade: String(d.cidade || ''),
        estado: String(d.estado || ''),
        endereco_corrigido_em: d.endereco_corrigido_em ? String(d.endereco_corrigido_em) : undefined,
        classificacao: String(d.classificacao || ''),
        verificacao: normalizeVerificacao(d.verificacao ?? d.verification),
        ativo: isAtivo,
        motivo_denuncia: String(d.motivo_denuncia || defaultReason),
        motivo_report: String(d.motivo_denuncia || defaultReason),
        total_reports: 1,
        outras_revisoes_solicitadas: false,
        historico_reports: [
          {
            motivo: String(d.motivo_denuncia || defaultReason),
            data: dataIso
          }
        ],
        revisada: isRevisada,
        resultado_revisao: resultadoRevisao,
        data_revisao: d.data_revisao ? String(d.data_revisao) : undefined,
        legacyDocIds: [ocorrenciaId],
        possivel_duplicidade: false,
        origem_duplicidade: false,
        duplicidade_de_id: '',
        rotulo_duplicidade: ''
      });
    });
  }

  const list = Array.from(groupedByOcorrencia.values());

  // Busca a foto da ocorrência original (`duplicidade_de_id`) e hidrata `descricao` / dados da ocorrência original se ausentes
  await Promise.all(
    list.map(async (item) => {
      if (((!item.descricao && item.natureza === 'urbana') || !item.fotoUrl || !item.fotoUrl2) && item.ocorrenciaId) {
        try {
          const selfSnap = await getDoc(doc(db, OCORRENCIAS_COLLECTION, item.ocorrenciaId));
          if (selfSnap.exists()) {
            const selfData = selfSnap.data() || {};
            if (selfData.descricao) {
              item.descricao = String(selfData.descricao).trim();
            }
            if (!item.fotoUrl && (selfData.fotoUrl || selfData.foto || selfData.image)) {
              item.fotoUrl = String(selfData.fotoUrl || selfData.foto || selfData.image).trim();
            }
            if (!item.fotoUrl2 && selfData.fotoUrl2) {
              item.fotoUrl2 = String(selfData.fotoUrl2).trim();
            }
            item.fotosUrls = [item.fotoUrl, item.fotoUrl2 || ''].filter(Boolean);
            if ((!item.natureza || item.natureza === 'infracao_veicular') && selfData.natureza === 'urbana') {
              item.natureza = 'urbana';
            }
          }
        } catch {}
      }

      if (!item.duplicidade_de_id || item.duplicidade_original_fotoUrl) return;
      try {
        const origSnap = await getDoc(doc(db, OCORRENCIAS_COLLECTION, item.duplicidade_de_id));
        if (origSnap.exists()) {
          const origData = origSnap.data() || {};
          const origPhoto = String(origData.fotoUrl || origData.foto || origData.image || '').trim();
          const origPhoto2 = origData.fotoUrl2 ? String(origData.fotoUrl2).trim() : '';
          if (origPhoto) {
            item.duplicidade_original_fotoUrl = origPhoto;
          }
          if (origPhoto2) {
            item.duplicidade_original_fotoUrl2 = origPhoto2;
          }
        }
      } catch {}
    })
  );

  // Se houver documentos duplicados da mesma ocorrenciaId (ex: um ID legado aleatório + outro com ocorrenciaId),
  // consolida todos os dados em `item.id` e remove os documentos duplicados extras.
  await Promise.all(
    list.map(async (item) => {
      const extraDocIds = (item.legacyDocIds || []).filter((docId) => docId && docId !== item.id);
      if (extraDocIds.length === 0) return;
      try {
        const canonicalRef = doc(db, REPORTADAS_COLLECTION, item.id);
        const {
          legacyDocIds,
          duplicidade_original_fotoUrl,
          duplicidade_original_fotoUrl2,
          ...cleanItemData
        } = item;
        await setDoc(canonicalRef, cleanItemData, { merge: true });
        await Promise.all(
          extraDocIds.map((dupId) =>
            deleteDoc(doc(db, REPORTADAS_COLLECTION, dupId)).catch(() => {})
          )
        );
        item.legacyDocIds = [item.id];
      } catch {}
    })
  );

  list.sort((a, b) => {
    const timeA = new Date(a.ultima_data_report || a.data_report).getTime() || 0;
    const timeB = new Date(b.ultima_data_report || b.data_report).getTime() || 0;
    return timeB - timeA;
  });

  return list;
}

/**
 * Aplica a validação do administrador sobre uma ocorrência reportada ou com possível duplicidade:
 * - Para reports tradicionais (fluxo principal):
 *   - `decision === 'improcedente'`: A denúncia não procede (mantém/ativa a ocorrência no mapa).
 *   - `decision === 'procedente'`: A denúncia procede (inativa a ocorrência).
 *   - `decision === 'duplicidade'`: Marca a ocorrência como duplicada no report comum (inativa a ocorrência).
 * - Para averiguação de Possível Duplicidade (detectada automaticamente pelo sistema):
 *   - `decision === 'nao_duplicidade'`: Marca que NÃO é duplicidade (`possivel_duplicidade: false`, `ativo: true`), desagrupa os pins, passa ao fluxo principal e INCREMENTA (+1) a contagem de denúncias.
 *   - `decision === 'indefinido'`: Mantém ativa como possível duplicidade (`possivel_duplicidade: true`, `ativo: true`), SEM incrementar na contagem.
 *   - `decision === 'duplicidade'`: Confirma que É duplicidade e INATIVA a denúncia (`ativo: false`), sem incrementar na contagem.
 */
export async function reviewReportedIncidentInFirebase(params: {
  item: ReportedIncidentPanelItem;
  decision: ReportReviewDecision;
  observacaoAdmin?: string;
  reviewerEmail?: string;
}): Promise<ReportedIncidentPanelItem> {
  if (isFirebaseMockEnabled()) {
    return mockReviewReportedIncidentInFirebase(params);
  }
  const { item, decision, observacaoAdmin = '', reviewerEmail = '' } = params;
  const ocorrenciaId = (item.ocorrenciaId || item.id || '').trim();
  if (!ocorrenciaId) {
    throw new Error('ID da ocorrência inválido para revisão.');
  }

  const { db } = getFirebaseServices();
  const ocorrenciaRef = doc(db, OCORRENCIAS_COLLECTION, ocorrenciaId);

  let wasActiveInOcorrencias = Boolean(item.ativo);
  let isUrbana = item.natureza === 'urbana';
  let wasPossivelDuplicidadeInOcorrencias = Boolean(item.possivel_duplicidade);

  try {
    const ocorrenciaSnap = await getDoc(ocorrenciaRef);
    if (ocorrenciaSnap.exists()) {
      const d = ocorrenciaSnap.data() || {};
      wasActiveInOcorrencias =
        d.ativo !== undefined && d.ativo !== ''
          ? d.ativo === true || String(d.ativo).toLowerCase() === 'true'
          : true;
      isUrbana = d.natureza === 'urbana';
      wasPossivelDuplicidadeInOcorrencias = Boolean(
        d.possivel_duplicidade === true ||
          String(d.possivel_duplicidade).toLowerCase() === 'true'
      );
    }
  } catch {}

  // Uma ocorrência só estava contabilizada nas estatísticas se estava ativa E não estava marcada como possível duplicidade
  const wasCountedInStats = wasActiveInOcorrencias && !wasPossivelDuplicidadeInOcorrencias;

  let targetAtivo = true;
  let targetPossivelDuplicidade = false;
  let targetRotuloDuplicidade = '';

  if (decision === 'nao_duplicidade') {
    targetAtivo = true;
    targetPossivelDuplicidade = false;
    targetRotuloDuplicidade = '';
  } else if (decision === 'indefinido') {
    targetAtivo = true;
    targetPossivelDuplicidade = true;
    targetRotuloDuplicidade = 'Possível duplicidade';
  } else if (decision === 'duplicidade') {
    targetAtivo = false;
    targetPossivelDuplicidade = false;
    targetRotuloDuplicidade = '';
  } else if (decision === 'improcedente') {
    targetAtivo = true;
    targetPossivelDuplicidade = false;
    targetRotuloDuplicidade = '';
  } else if (decision === 'procedente') {
    targetAtivo = false;
    targetPossivelDuplicidade = false;
    targetRotuloDuplicidade = '';
  }

  const clearDuplicityLink = decision === 'nao_duplicidade' || decision === 'improcedente';
  const targetOrigemDuplicidade = decision === 'indefinido';
  const shouldBeCountedInStats = targetAtivo && !targetPossivelDuplicidade;
  const nowIso = new Date().toISOString();

  // 1. Atualiza o documento na coleção `ocorrencias`
  // Qualquer decisão da moderação encerra o estado "Em revisão de denúncia" (foto volta a ser exibida se ativa)
  await setDoc(
    ocorrenciaRef,
    {
      ativo: targetAtivo,
      possivel_duplicidade: targetPossivelDuplicidade,
      rotulo_duplicidade: targetRotuloDuplicidade,
      origem_duplicidade: targetOrigemDuplicidade,
      ...(clearDuplicityLink ? { duplicidade_de_id: '' } : {}),
      [REPORT_REVIEW_FLAG_FIELD]: false,
      revisada_admin: true,
      resultado_revisao: decision,
      data_revisao: nowIso,
      ...(targetAtivo ? { motivo_denuncia: '' } : {})
    },
    { merge: true }
  );

  // 2. Atualiza apenas o documento existente na coleção `reportadas` (sem criar segundo documento)
  const targetReportDocId = (item.id || ocorrenciaId).trim();
  const reportUpdatePayload = {
    ocorrenciaId,
    ativo: targetAtivo,
    possivel_duplicidade: targetPossivelDuplicidade,
    rotulo_duplicidade: targetRotuloDuplicidade,
    origem_duplicidade: targetOrigemDuplicidade,
    ...(clearDuplicityLink ? { duplicidade_de_id: '' } : {}),
    [REPORT_REVIEW_FLAG_FIELD]: false,
    revisada: true,
    status_revisao: 'revisada',
    resultado_revisao: decision,
    data_revisao: nowIso,
    revisado_por: reviewerEmail,
    observacao_admin: observacaoAdmin.trim(),
    total_reports: item.total_reports,
    outras_revisoes_solicitadas: item.total_reports > 1,
    historico_reports: item.historico_reports
  };

  await setDoc(doc(db, REPORTADAS_COLLECTION, targetReportDocId), reportUpdatePayload, {
    merge: true
  });

  // Caso existam documentos duplicados legados com outro ID para a mesma ocorrenciaId, remove as duplicatas
  const extraDocIds = (item.legacyDocIds || []).filter(
    (docId) => docId && docId !== targetReportDocId
  );
  if (extraDocIds.length > 0) {
    await Promise.all(
      extraDocIds.map((dupId) =>
        deleteDoc(doc(db, REPORTADAS_COLLECTION, dupId)).catch(() => {})
      )
    );
  }

  // 3. Atualiza cache local de ocorrências do mapa (desagrupando os pins se nao_duplicidade)
  if (!targetAtivo) {
    removeIncidentFromLocalCache(ocorrenciaId);
  } else if (typeof window !== 'undefined') {
    const restoredPhotos = [item.fotoUrl, item.fotoUrl2 || ''].filter(Boolean);
    const patchCacheItem = (inc: ReportedIncident): ReportedIncident =>
      inc.id === ocorrenciaId
        ? {
            ...inc,
            ativo: true,
            possivel_duplicidade: targetPossivelDuplicidade,
            rotulo_duplicidade: targetRotuloDuplicidade,
            ...(clearDuplicityLink ? { duplicidade_de_id: '' } : {}),
            em_revisao_denuncia: false,
            data_revisao_denuncia: '',
            // Restaura as fotos removidas do cache enquanto a ocorrência estava em revisão de denúncia
            ...(inc.em_revisao_denuncia && restoredPhotos.length > 0
              ? {
                  fotoUrl: restoredPhotos[0],
                  fotoUrl2: restoredPhotos[1] || '',
                  fotosUrls: restoredPhotos,
                  maskedImageUrl: restoredPhotos[0]
                }
              : {})
          }
        : inc;

    try {
      const cached = loadIncidentsFromLocalCache().map(patchCacheItem);
      localStorage.setItem('multei_cached_incidents', JSON.stringify(cached));
    } catch {}

    try {
      const entries = loadRegionCacheEntries().map((entry) => ({
        ...entry,
        incidents: (entry.incidents || []).map(patchCacheItem)
      }));
      saveRegionCacheEntries(entries);
    } catch {}
  }

  // 4. Ajusta as estatísticas e emite o evento ao vivo conforme a transição de contabilização
  const category: MulteiLiveCategory = isUrbana ? 'mobilidadeUrbana' : 'infracoesTransito';
  const reviewMeta: MulteiLiveEventMeta = {
    cidade: String(item.cidade || ''),
    estado: String(item.estado || ''),
    bairro: String(item.bairro || ''),
    rua: String(item.rua || ''),
    natureza: String(item.natureza || ''),
    ocorrenciaId,
    action: 'revisao'
  };

  if (!wasCountedInStats && shouldBeCountedInStats) {
    // Ex: marcada como "Não é duplicidade" (ou improcedente em ocorrência comum que estava inativa) -> incrementa +1 na contagem
    adjustCachedStats({
      totalGeralDelta: 1,
      infracoesTransitoDelta: isUrbana ? 0 : 1,
      mobilidadeUrbanaDelta: isUrbana ? 1 : 0,
      resolvidosDelta: 0
    });
    void notifyMulteiLiveDelta(category, 1, reviewMeta);
    try {
      const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
      await setDoc(
        statsRef,
        {
          totalGeral: increment(1),
          [category]: increment(1),
          updatedAt: nowIso
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('[firebaseService] Aviso ao incrementar estatísticas na revisão:', err);
    }
  } else if (wasCountedInStats && !shouldBeCountedInStats) {
    // Estava contabilizada e passou a não contabilizar (ex: procedente, duplicidade ou indefinido após nao_duplicidade) -> subtrai -1
    adjustCachedStats({
      totalGeralDelta: -1,
      infracoesTransitoDelta: isUrbana ? 0 : -1,
      mobilidadeUrbanaDelta: isUrbana ? -1 : 0,
      resolvidosDelta: 0
    });
    void notifyMulteiLiveDelta(category, -1, reviewMeta);
    try {
      const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
      await setDoc(
        statsRef,
        {
          totalGeral: increment(-1),
          [category]: increment(-1),
          updatedAt: nowIso
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('[firebaseService] Aviso ao decrementar estatísticas na revisão:', err);
    }
  }

  void notifyMulteiLiveDelta('reportadas', 1, reviewMeta);
  void notifyMulteiLiveDelta('denunciasPainel', 1, reviewMeta);

  return {
    ...item,
    ativo: targetAtivo,
    possivel_duplicidade: targetPossivelDuplicidade,
    rotulo_duplicidade: targetRotuloDuplicidade,
    origem_duplicidade: targetOrigemDuplicidade,
    duplicidade_de_id: clearDuplicityLink ? '' : item.duplicidade_de_id,
    duplicidade_original_fotoUrl: clearDuplicityLink
      ? undefined
      : item.duplicidade_original_fotoUrl,
    revisada: true,
    em_revisao_denuncia: false,
    resultado_revisao: decision,
    data_revisao: nowIso,
    revisado_por: reviewerEmail,
    observacao_admin: observacaoAdmin.trim()
  };
}

export interface IncidentAddressInput {
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;
}

const ADDRESS_FIELD_LIMITS = { rua: 160, bairro: 120, cidade: 120 } as const;

const cleanAddressText = (raw: unknown, max: number) =>
  String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/**
 * Valida e normaliza o endereço digitado pela moderação. Lança erro com `code = 'INVALID_ADDRESS'`
 * (mensagem segura para exibir) quando cidade ou UF estiverem ausentes/ inválidas.
 */
export function sanitizeIncidentAddressInput(input: Partial<IncidentAddressInput>): IncidentAddressInput {
  const rua = cleanAddressText(input.rua, ADDRESS_FIELD_LIMITS.rua);
  const bairro = cleanAddressText(input.bairro, ADDRESS_FIELD_LIMITS.bairro);
  const cidade = cleanAddressText(input.cidade, ADDRESS_FIELD_LIMITS.cidade);
  const estado = (normalizeState(cleanAddressText(input.estado, 40)) || '').toUpperCase();
  const fail = (message: string) => {
    const err = new Error(message) as Error & { code?: string };
    err.code = 'INVALID_ADDRESS';
    return err;
  };
  if (!cidade) throw fail('Informe a cidade.');
  if (!estado || !isValidBrazilUF(estado)) throw fail('Escolha um estado (UF) válido.');
  return { rua, bairro, cidade, estado };
}

/**
 * Moderação (admin) corrige o endereço de uma ocorrência no próprio registro, sem duplicar:
 * atualiza `ocorrencias/{id}`, os documentos de `reportadas` e `resolvidos` ligados a ela e os
 * caches locais do mapa. Grava quem corrigiu e quando (trilha de auditoria).
 */
export async function updateIncidentAddressInFirebase(params: {
  item: Pick<ReportedIncidentPanelItem, 'id' | 'ocorrenciaId' | 'legacyDocIds'>;
  address: Partial<IncidentAddressInput>;
  editorLabel?: string;
}): Promise<IncidentAddressInput & { endereco_corrigido_em: string }> {
  const address = sanitizeIncidentAddressInput(params.address);
  if (isFirebaseMockEnabled()) {
    return mockUpdateIncidentAddressInFirebase({ ...params, address });
  }
  const ocorrenciaId = String(params.item.ocorrenciaId || params.item.id || '').trim();
  if (!ocorrenciaId || ocorrenciaId.includes('/')) {
    throw new Error('ID da ocorrência inválido para correção de endereço.');
  }

  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const editor = String(params.editorLabel || '').trim().slice(0, 200);
  const payload = {
    ...address,
    ...buildCityStateKeys(address.cidade, address.estado),
    endereco_corrigido_em: nowIso,
    endereco_corrigido_por: editor
  };

  // 1. Documento principal da ocorrência (o que aparece no mapa)
  await setDoc(doc(db, OCORRENCIAS_COLLECTION, ocorrenciaId), payload, { merge: true });

  // 2. Cópias ligadas: reportadas (inclui IDs legados) e resolvidos, se existir
  const reportDocIds = Array.from(
    new Set(
      [params.item.id, ocorrenciaId, ...(params.item.legacyDocIds || [])]
        .map((v) => String(v || '').trim())
        .filter((v) => v && !v.includes('/'))
    )
  );
  await Promise.all(
    reportDocIds.map(async (docId) => {
      try {
        const ref = doc(db, REPORTADAS_COLLECTION, docId);
        const snap = await getDoc(ref);
        if (snap.exists()) await setDoc(ref, payload, { merge: true });
      } catch {}
    })
  );
  try {
    const resolvedRef = doc(db, RESOLVIDOS_COLLECTION, ocorrenciaId);
    const resolvedSnap = await getDoc(resolvedRef);
    if (resolvedSnap.exists()) await setDoc(resolvedRef, payload, { merge: true });
  } catch {}

  // 3. Caches locais do mapa refletem o novo endereço imediatamente
  patchIncidentInLocalCaches(ocorrenciaId, (inc) => ({
    ...inc,
    ...address,
    ...buildCityStateKeys(address.cidade, address.estado),
    endereco_corrigido_em: nowIso,
    description: [address.rua, address.bairro, address.cidade, address.estado].filter(Boolean).join(' - ')
  }));

  void notifyMulteiLiveDelta('denunciasPainel', 1, {
    cidade: address.cidade,
    estado: address.estado,
    bairro: address.bairro,
    rua: address.rua,
    ocorrenciaId,
    action: 'revisao'
  });

  return { ...address, endereco_corrigido_em: nowIso };
}

/**
 * Reconcilia uma lista de ocorrências em memória (ex.: snapshot SPA do mapa) com os caches locais
 * mais recentes atualizados por edições feitas no painel (endereço, tipo, foto ou revisão).
 */
export function applyLocalIncidentCachePatches(list: ReportedIncident[]): ReportedIncident[] {
  if (!Array.isArray(list) || list.length === 0 || typeof window === 'undefined') return list;
  const cachedById = new Map<string, ReportedIncident>();
  try {
    for (const entry of loadRegionCacheEntries()) {
      for (const inc of entry.incidents || []) {
        if (inc?.id) cachedById.set(String(inc.id).trim(), inc);
      }
    }
    for (const inc of loadIncidentsFromLocalCache()) {
      if (inc?.id) cachedById.set(String(inc.id).trim(), inc);
    }
  } catch {
    return list;
  }
  if (cachedById.size === 0) return list;
  return list.map((inc) => {
    const id = String(inc?.id || '').trim();
    if (!id) return inc;
    const cached = cachedById.get(id);
    if (!cached) return inc;
    return {
      ...inc,
      rua: cached.rua ?? inc.rua,
      bairro: cached.bairro ?? inc.bairro,
      cidade: cached.cidade ?? inc.cidade,
      estado: cached.estado ?? inc.estado,
      cidade_key: cached.cidade_key ?? inc.cidade_key,
      estado_key: cached.estado_key ?? inc.estado_key,
      endereco_corrigido_em: cached.endereco_corrigido_em ?? inc.endereco_corrigido_em,
      description: cached.description ?? inc.description,
      natureza: cached.natureza ?? inc.natureza,
      verificacao: cached.verificacao ?? inc.verificacao,
      fotoUrl: cached.fotoUrl ?? inc.fotoUrl,
      fotoUrl2: cached.fotoUrl2 ?? inc.fotoUrl2,
      fotosUrls: cached.fotosUrls ?? inc.fotosUrls,
      maskedImageUrl: cached.maskedImageUrl ?? inc.maskedImageUrl,
      em_revisao_denuncia: cached.em_revisao_denuncia ?? inc.em_revisao_denuncia
    };
  });
}

function patchIncidentInLocalCaches(
  ocorrenciaId: string,
  patchItem: (inc: ReportedIncident) => ReportedIncident
): void {
  if (typeof window === 'undefined') return;
  const patch = (inc: ReportedIncident): ReportedIncident =>
    inc.id === ocorrenciaId ? patchItem(inc) : inc;
  try {
    const cached = loadIncidentsFromLocalCache().map(patch);
    localStorage.setItem('multei_cached_incidents', JSON.stringify(cached));
  } catch {}
  try {
    saveRegionCacheEntries(
      loadRegionCacheEntries().map((entry) => ({ ...entry, incidents: (entry.incidents || []).map(patch) }))
    );
  } catch {}
}

export type IncidentNatureza = 'infracao_veicular' | 'urbana';
export type IncidentVerificacao = 'exclusiva' | 'transferencia' | 'pedestre' | 'rampa' | '';

export interface IncidentTypeInput {
  natureza: IncidentNatureza;
  verificacao?: IncidentVerificacao | string;
}

const ALLOWED_INCIDENT_NATUREZAS: ReadonlySet<string> = new Set<IncidentNatureza>([
  'infracao_veicular',
  'urbana'
]);
const ALLOWED_INCIDENT_VERIFICACOES: ReadonlySet<string> = new Set<IncidentVerificacao>([
  '',
  'exclusiva',
  'transferencia',
  'pedestre',
  'rampa'
]);

/**
 * Valida e normaliza o tipo de ocorrência (e enquadramento opcional de trânsito) contra allow-lists
 * estritas. Lança erro com `code = 'INVALID_TYPE'` quando o valor não é permitido.
 */
export function sanitizeIncidentTypeInput(input: Partial<IncidentTypeInput>): {
  natureza: IncidentNatureza;
  verificacao: IncidentVerificacao;
} {
  const fail = (message: string) => {
    const err = new Error(message) as Error & { code?: string };
    err.code = 'INVALID_TYPE';
    return err;
  };
  const rawNatureza = typeof input.natureza === 'string' ? input.natureza.trim() : '';
  if (!ALLOWED_INCIDENT_NATUREZAS.has(rawNatureza)) {
    throw fail('Selecione um tipo de ocorrência válido.');
  }
  const natureza = rawNatureza as IncidentNatureza;
  if (natureza === 'urbana') {
    return { natureza, verificacao: '' };
  }
  const rawVerificacao =
    input.verificacao === undefined || input.verificacao === null
      ? ''
      : typeof input.verificacao === 'string'
        ? input.verificacao.trim()
        : '__invalid__';
  if (!ALLOWED_INCIDENT_VERIFICACOES.has(rawVerificacao)) {
    throw fail('Selecione um tipo de infração válido.');
  }
  return { natureza, verificacao: rawVerificacao as IncidentVerificacao };
}

/**
 * Moderação (admin) corrige o tipo de ocorrência (`natureza` e, quando trânsito, `verificacao`)
 * no próprio registro, sem duplicar: atualiza `ocorrencias/{id}`, os documentos de `reportadas`
 * e `resolvidos` ligados a ela, ajusta `estatisticas/resumo` quando a ocorrência já está
 * contabilizada e sincroniza os caches locais do mapa. Grava trilha de auditoria.
 */
export async function updateIncidentTypeInFirebase(params: {
  item: Pick<
    ReportedIncidentPanelItem,
    | 'id'
    | 'ocorrenciaId'
    | 'legacyDocIds'
    | 'natureza'
    | 'verificacao'
    | 'ativo'
    | 'possivel_duplicidade'
    | 'cidade'
    | 'estado'
    | 'bairro'
    | 'rua'
  >;
  type: Partial<IncidentTypeInput>;
  editorLabel?: string;
}): Promise<{ natureza: IncidentNatureza; verificacao: IncidentVerificacao; tipo_corrigido_em: string }> {
  const sanitized = sanitizeIncidentTypeInput(params.type);
  if (isFirebaseMockEnabled()) {
    return mockUpdateIncidentTypeInFirebase({ ...params, type: sanitized });
  }
  const ocorrenciaId = String(params.item.ocorrenciaId || params.item.id || '').trim();
  if (!ocorrenciaId || ocorrenciaId.includes('/')) {
    throw new Error('ID da ocorrência inválido para correção de tipo.');
  }

  const { db, auth } = getFirebaseServices();
  // TODO(security): seguindo `updateIncidentAddressInFirebase` e `reviewReportedIncidentInFirebase`,
  // a escrita vai direto ao Firestore via Firebase SDK autenticado; a verificação de papel `admin`
  // no servidor depende das Firestore Security Rules. Abaixo garantimos fail-closed sem sessão ativa.
  if (!auth?.currentUser) {
    const err = new Error('Sessão administrativa expirada. Faça login novamente no painel.') as Error & {
      code?: string;
    };
    err.code = 'PERMISSION_DENIED';
    throw err;
  }

  const ocorrenciaRef = doc(db, OCORRENCIAS_COLLECTION, ocorrenciaId);
  const ocorrenciaSnap = await getDoc(ocorrenciaRef);
  const hasOcorrencia = ocorrenciaSnap.exists();
  const ocData = hasOcorrencia ? ocorrenciaSnap.data() || {} : null;

  const previousNatureza: IncidentNatureza =
    (hasOcorrencia ? String(ocData?.natureza || '').trim() : String(params.item.natureza || '').trim()) ===
    'urbana'
      ? 'urbana'
      : 'infracao_veicular';
  const previousVerificacao: IncidentVerificacao = hasOcorrencia
    ? normalizeVerificacao(ocData?.verificacao ?? ocData?.verification)
    : normalizeVerificacao(params.item.verificacao);

  const itemNatureza: IncidentNatureza =
    String(params.item.natureza || '').trim() === 'urbana' ? 'urbana' : 'infracao_veicular';
  const itemVerificacao: IncidentVerificacao = normalizeVerificacao(params.item.verificacao);

  const nowIso = new Date().toISOString();
  const naturezaChanged = previousNatureza !== sanitized.natureza;
  const verificacaoChanged = previousVerificacao !== sanitized.verificacao;
  if (
    hasOcorrencia &&
    !naturezaChanged &&
    !verificacaoChanged &&
    itemNatureza === sanitized.natureza &&
    itemVerificacao === sanitized.verificacao
  ) {
    return { ...sanitized, tipo_corrigido_em: nowIso };
  }

  const wasActive = hasOcorrencia
    ? ocData?.ativo !== undefined && ocData?.ativo !== ''
      ? ocData.ativo === true || String(ocData.ativo).toLowerCase() === 'true'
      : true
    : Boolean(params.item.ativo);
  const wasPossivelDuplicidade = Boolean(
    hasOcorrencia
      ? ocData?.possivel_duplicidade === true ||
          String(ocData.possivel_duplicidade).toLowerCase() === 'true'
      : params.item.possivel_duplicidade
  );
  const isCountedInStats = wasActive && !wasPossivelDuplicidade;

  const editor = cleanAddressText(params.editorLabel, 200);
  const payload = {
    natureza: sanitized.natureza,
    verificacao: sanitized.verificacao,
    tipo_corrigido_em: nowIso,
    tipo_corrigido_por: editor
  };

  let updatedAnyDoc = false;
  // 1. Documento principal da ocorrência (sem criar documento fantasma se não existir)
  if (hasOcorrencia) {
    await setDoc(ocorrenciaRef, payload, { merge: true });
    updatedAnyDoc = true;
  }

  // 2. Cópias ligadas: reportadas (inclui IDs legados) e resolvidos, se existir
  const reportDocIds = Array.from(
    new Set(
      [params.item.id, ocorrenciaId, ...(params.item.legacyDocIds || [])]
        .map((v) => String(v || '').trim())
        .filter((v) => v && !v.includes('/'))
    )
  );
  const reportResults = await Promise.all(
    reportDocIds.map(async (docId) => {
      try {
        const ref = doc(db, REPORTADAS_COLLECTION, docId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await setDoc(ref, payload, { merge: true });
          return true;
        }
      } catch {}
      return false;
    })
  );
  if (reportResults.some(Boolean)) updatedAnyDoc = true;

  if (!updatedAnyDoc) {
    const err = new Error('Ocorrência não encontrada para atualização de tipo.') as Error & {
      code?: string;
    };
    err.code = 'NOT_FOUND';
    throw err;
  }

  try {
    const resolvedRef = doc(db, RESOLVIDOS_COLLECTION, ocorrenciaId);
    const resolvedSnap = await getDoc(resolvedRef);
    if (resolvedSnap.exists()) await setDoc(resolvedRef, payload, { merge: true });
  } catch {}

  // 3. Ajusta contadores por categoria sem alterar totalGeral quando já contabilizada
  if (naturezaChanged && isCountedInStats) {
    const infracoesTransitoDelta = sanitized.natureza === 'urbana' ? -1 : 1;
    const mobilidadeUrbanaDelta = sanitized.natureza === 'urbana' ? 1 : -1;
    adjustCachedStats({
      totalGeralDelta: 0,
      infracoesTransitoDelta,
      mobilidadeUrbanaDelta,
      resolvidosDelta: 0
    });
    try {
      const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
      await setDoc(
        statsRef,
        {
          infracoesTransito: increment(infracoesTransitoDelta),
          mobilidadeUrbana: increment(mobilidadeUrbanaDelta),
          updatedAt: nowIso
        },
        { merge: true }
      );
    } catch {
      console.warn('[firebaseService] Aviso ao ajustar estatísticas após correção de tipo.');
    }
  }

  // 4. Caches locais do mapa refletem o novo tipo imediatamente
  patchIncidentInLocalCaches(ocorrenciaId, (inc) => ({
    ...inc,
    natureza: sanitized.natureza,
    verificacao: sanitized.verificacao
  }));

  if (naturezaChanged || verificacaoChanged) {
    void notifyMulteiLiveDelta('denunciasPainel', 1, {
      cidade: String(params.item.cidade || ''),
      estado: String(params.item.estado || ''),
      bairro: String(params.item.bairro || ''),
      rua: String(params.item.rua || ''),
      natureza: sanitized.natureza,
      ocorrenciaId,
      action: 'revisao'
    });
  }

  return { ...sanitized, tipo_corrigido_em: nowIso };
}

const SAFE_INCIDENT_ID_PATTERN = /^[A-Za-z0-9_-]{3,128}$/;
const SAFE_STORAGE_INCIDENT_PATH_PATTERN = /^ocorrencias\/[A-Za-z0-9_-]+\.(?:webp|jpe?g|png)$/i;
const ALLOWED_REPLACE_IMAGE_DATA_URL_PATTERN = /^data:(image\/(?:webp|jpeg|png));base64,/i;
const MAX_REPLACE_IMAGE_BYTES = Math.floor(9.5 * 1024 * 1024); // Margem segura abaixo dos 10 MB nas Storage Rules

function extractIncidentStoragePathFromUrl(rawUrl: string): string | null {
  const clean = String(rawUrl || '').trim();
  if (!clean) return null;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'firebasestorage.googleapis.com' && !host.endsWith('.firebasestorage.app')) {
      return null;
    }
    const marker = '/o/';
    const idx = parsed.pathname.indexOf(marker);
    if (idx < 0) return null;
    const encodedPath = parsed.pathname.slice(idx + marker.length);
    const decodedPath = decodeURIComponent(encodedPath).replace(/^\/+/, '');
    if (decodedPath.includes('..') || !SAFE_STORAGE_INCIDENT_PATH_PATTERN.test(decodedPath)) {
      return null;
    }
    return decodedPath;
  } catch {
    return null;
  }
}

function hasValidImageMagicBytes(bytes: Uint8Array, contentType: string): boolean {
  if (!bytes || bytes.byteLength < 12) return false;
  if (contentType === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (contentType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  return false;
}

async function evictIncidentImageCaches(urls: Array<string | undefined>, ocorrenciaId?: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const cleanUrls = Array.from(new Set(urls.map((u) => String(u || '').trim()).filter(Boolean)));
  if (ocorrenciaId) {
    recentIncidentBase64Memory.delete(ocorrenciaId);
  }
  for (const url of cleanUrls) {
    recentIncidentBase64Memory.delete(url);
    evictShareImageCache(url);
    const memBlobUrl = inMemoryImageBlobUrls.get(url);
    if (memBlobUrl) {
      inMemoryImageBlobUrls.delete(url);
      if (memBlobUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(memBlobUrl);
        } catch {}
      }
    }
  }
  if ('caches' in window && cleanUrls.length > 0) {
    try {
      const cache = await window.caches.open(IMAGE_CACHE_NAME);
      await Promise.all(cleanUrls.map((url) => cache.delete(url, { ignoreVary: true }).catch(() => false)));
    } catch {}
  }
}

/**
 * Carrega a foto de uma ocorrência como `blob:` (ou `data:`) de mesma origem para edição
 * em Canvas 2D sem taint de CORS, priorizando o SDK autenticado do Firebase Storage.
 */
export async function fetchIncidentPhotoBlobUrlForEditing(params: {
  ocorrenciaId: string;
  photoIndex: 0 | 1;
  photoUrl: string;
}): Promise<{ objectUrl: string; revoke: () => void }> {
  if (typeof window === 'undefined') {
    throw new Error('Edição de foto disponível apenas no navegador.');
  }
  const rawUrl = String(params.photoUrl || '').trim();
  const ocorrenciaId = String(params.ocorrenciaId || '').trim();
  const photoIndex: 0 | 1 = params.photoIndex === 1 ? 1 : 0;

  if (rawUrl.startsWith('data:image/')) {
    return { objectUrl: rawUrl, revoke: () => {} };
  }

  const wrapBlob = (blob: Blob) => {
    const objectUrl = URL.createObjectURL(blob);
    return {
      objectUrl,
      revoke: () => {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {}
      }
    };
  };

  if (isFirebaseMockEnabled() || rawUrl.startsWith('/api/multei/mock-photo') || rawUrl.startsWith('blob:')) {
    const resolved = rawUrl.startsWith('/api/multei/mock-photo') ? resolveMockPhotoUrl(rawUrl) : rawUrl;
    if (resolved.startsWith('data:image/')) {
      return { objectUrl: resolved, revoke: () => {} };
    }
    const resp = await fetch(resolved, { credentials: 'same-origin', cache: 'no-store' });
    if (resp.ok) {
      const blob = await resp.blob();
      if (blob.size > 0) return wrapBlob(blob);
    }
  }

  // 1. SDK autenticado do Firebase Storage (usa o caminho exato da URL ou o caminho canônico)
  if (!isFirebaseMockEnabled()) {
    const pathFromUrl = extractIncidentStoragePathFromUrl(rawUrl);
    const canonicalPath =
      SAFE_INCIDENT_ID_PATTERN.test(ocorrenciaId)
        ? photoIndex === 1
          ? `ocorrencias/${ocorrenciaId}_2.webp`
          : `ocorrencias/${ocorrenciaId}.webp`
        : null;
    const candidatePaths = Array.from(new Set([pathFromUrl, canonicalPath].filter(Boolean) as string[]));
    if (candidatePaths.length > 0) {
      try {
        const { storage } = getFirebaseServices();
        for (const storagePath of candidatePaths) {
          try {
            const blob = await getBlob(storageRef(storage, storagePath));
            if (blob && blob.size > 0) {
              return wrapBlob(blob);
            }
          } catch {}
        }
      } catch {}
    }
  }

  // 2. Fallback: fetch CORS direto na URL pública (força reload para não reaproveitar resposta sem CORS)
  if (rawUrl && /^https:\/\//i.test(rawUrl)) {
    try {
      const resp = await fetch(rawUrl, { mode: 'cors', credentials: 'omit', cache: 'reload' });
      if (resp.ok) {
        const blob = await resp.blob();
        if (blob.size > 0) return wrapBlob(blob);
      }
    } catch {}
  }

  // 3. Fallback: CacheStorage não-opaco (caso a foto já esteja em cache local válido)
  if (rawUrl && 'caches' in window) {
    try {
      const cache = await window.caches.open(IMAGE_CACHE_NAME);
      const cached = await cache.match(rawUrl, { ignoreVary: true });
      if (cached && cached.ok && cached.type !== 'opaque') {
        const blob = await cached.blob();
        if (blob.size > 0) return wrapBlob(blob);
      }
    } catch {}
  }

  const err = new Error(
    'Não foi possível carregar a imagem para edição (verifique conexão ou CORS do Storage).'
  ) as Error & { code?: string };
  err.code = 'IMAGE_LOAD_FAILED';
  throw err;
}

/**
 * Moderação (admin) substitui uma foto (1ª ou 2ª) de uma ocorrência reportada por uma nova versão
 * com desfoque manual LGPD:
 * 1. Valida sessão/papel `admin`, ID da ocorrência, formato (allow-list + magic bytes) e tamanho (< 9,5 MB).
 * 2. Sobrescreve o arquivo canônico no Firebase Storage (`ocorrencias/{id}.webp` ou `_2.webp`),
 *    gerando nova `downloadURL` (novo token) e removendo arquivo legado caso o caminho tenha mudado.
 * 3. Atualiza `fotoUrl`, `fotoUrl2`, `fotosUrls` e trilha de auditoria em `ocorrencias/{id}` e `reportadas`.
 * 4. Limpa a URL antiga dos caches locais e atualiza o mapa/painel.
 */
export async function replaceIncidentPhotoInFirebase(params: {
  item: Pick<
    ReportedIncidentPanelItem,
    | 'id'
    | 'ocorrenciaId'
    | 'legacyDocIds'
    | 'fotoUrl'
    | 'fotoUrl2'
    | 'fotosUrls'
    | 'cidade'
    | 'estado'
    | 'bairro'
    | 'rua'
    | 'natureza'
  >;
  photoIndex: 0 | 1;
  imageDataUrl: string;
  editorLabel?: string;
}): Promise<{ fotoUrl: string; fotoUrl2: string; fotosUrls: string[]; foto_editada_em: string }> {
  const ocorrenciaId = String(params.item.ocorrenciaId || params.item.id || '').trim();
  if (!SAFE_INCIDENT_ID_PATTERN.test(ocorrenciaId)) {
    const err = new Error('ID da ocorrência inválido para atualização de foto.') as Error & { code?: string };
    err.code = 'INVALID_IMAGE';
    throw err;
  }
  const photoIndex: 0 | 1 = params.photoIndex === 1 ? 1 : 0;

  const rawDataUrl = String(params.imageDataUrl || '').trim();
  const mimeMatch = rawDataUrl.match(ALLOWED_REPLACE_IMAGE_DATA_URL_PATTERN);
  if (!mimeMatch) {
    const err = new Error('Formato de imagem não permitido. Use WebP, JPEG ou PNG.') as Error & { code?: string };
    err.code = 'INVALID_IMAGE';
    throw err;
  }

  let bytes: Uint8Array;
  let contentType: string;
  try {
    const decoded = base64ToUint8Array(rawDataUrl);
    bytes = decoded.bytes;
    contentType = decoded.contentType;
  } catch {
    const err = new Error('Não foi possível decodificar a imagem editada.') as Error & { code?: string };
    err.code = 'INVALID_IMAGE';
    throw err;
  }

  if (
    bytes.byteLength < 100 ||
    bytes.byteLength > MAX_REPLACE_IMAGE_BYTES ||
    !hasValidImageMagicBytes(bytes, contentType)
  ) {
    const err = new Error('A imagem editada é inválida ou excede o limite de tamanho permitido.') as Error & {
      code?: string;
    };
    err.code = 'INVALID_IMAGE';
    throw err;
  }

  if (isFirebaseMockEnabled()) {
    const res = await mockReplaceIncidentPhotoInFirebase({
      ...params,
      photoIndex,
      imageDataUrl: rawDataUrl
    });
    const oldUrl = photoIndex === 1 ? params.item.fotoUrl2 : params.item.fotoUrl;
    await evictIncidentImageCaches([oldUrl], ocorrenciaId);
    return res;
  }

  const { db, storage, auth } = getFirebaseServices();
  // TODO(security): seguindo `updateIncidentTypeInFirebase` e `reviewReportedIncidentInFirebase`,
  // a escrita vai direto ao Firebase Storage e Firestore via SDK autenticado; a validação no servidor
  // depende das Firestore/Storage Security Rules. Abaixo garantimos fail-closed para sessão + papel admin.
  if (!auth?.currentUser) {
    const err = new Error('Sessão administrativa expirada. Faça login novamente no painel.') as Error & {
      code?: string;
    };
    err.code = 'PERMISSION_DENIED';
    throw err;
  }

  const profile = await resolveMulteiPanelUserProfile(auth.currentUser);
  if (!profile || profile.role !== 'admin' || profile.ativo === false) {
    const err = new Error('Ação permitida apenas para administradores.') as Error & { code?: string };
    err.code = 'PERMISSION_DENIED';
    throw err;
  }

  const ocorrenciaRef = doc(db, OCORRENCIAS_COLLECTION, ocorrenciaId);
  const ocorrenciaSnap = await getDoc(ocorrenciaRef);
  const hasOcorrencia = ocorrenciaSnap.exists();
  const ocData = hasOcorrencia ? ocorrenciaSnap.data() || {} : null;

  const reportDocIds = Array.from(
    new Set(
      [params.item.id, ocorrenciaId, ...(params.item.legacyDocIds || [])]
        .map((v) => String(v || '').trim())
        .filter((v) => SAFE_INCIDENT_ID_PATTERN.test(v))
    )
  );
  const existingReportSnaps = await Promise.all(
    reportDocIds.map(async (docId) => {
      try {
        const ref = doc(db, REPORTADAS_COLLECTION, docId);
        const snap = await getDoc(ref);
        return snap.exists() ? { docId, ref, data: snap.data() || {} } : null;
      } catch {
        return null;
      }
    })
  );
  const existingReports = existingReportSnaps.filter(Boolean) as Array<{
    docId: string;
    ref: ReturnType<typeof doc>;
    data: Record<string, any>;
  }>;

  if (!hasOcorrencia && existingReports.length === 0) {
    const err = new Error('Ocorrência não encontrada para substituição de foto.') as Error & { code?: string };
    err.code = 'NOT_FOUND';
    throw err;
  }

  const existingFotoUrl = String(
    ocData?.fotoUrl || existingReports[0]?.data?.fotoUrl || params.item.fotoUrl || ''
  ).trim();
  const existingFotoUrl2 = String(
    ocData?.fotoUrl2 ||
      (Array.isArray(ocData?.fotosUrls) ? ocData.fotosUrls[1] : '') ||
      existingReports[0]?.data?.fotoUrl2 ||
      params.item.fotoUrl2 ||
      ''
  ).trim();
  const oldUrl = photoIndex === 1 ? existingFotoUrl2 : existingFotoUrl;

  const ext = contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/png' ? 'png' : 'webp';
  const targetPath = photoIndex === 1 ? `ocorrencias/${ocorrenciaId}_2.${ext}` : `ocorrencias/${ocorrenciaId}.${ext}`;
  const targetRef = storageRef(storage, targetPath);
  const uploadMeta = {
    contentType,
    cacheControl: 'public, max-age=31536000, immutable'
  };

  try {
    await uploadBytes(targetRef, bytes, uploadMeta);
  } catch {
    await new Promise((r) => setTimeout(r, 600));
    await uploadBytes(targetRef, bytes, uploadMeta);
  }

  const newFotoUrl = await getDownloadURL(targetRef);
  if (!newFotoUrl || !newFotoUrl.startsWith('https://firebasestorage.googleapis.com/')) {
    throw new Error('URL de armazenamento inválida retornada após o envio da nova foto.');
  }

  const nextFotoUrl = photoIndex === 0 ? newFotoUrl : existingFotoUrl;
  const nextFotoUrl2 = photoIndex === 1 ? newFotoUrl : existingFotoUrl2;
  const nextFotosUrls = [nextFotoUrl, nextFotoUrl2].filter(Boolean);
  const nowIso = new Date().toISOString();
  const editor = cleanAddressText(params.editorLabel, 200);
  const payload = {
    fotoUrl: nextFotoUrl,
    fotoUrl2: nextFotoUrl2,
    fotosUrls: nextFotosUrls,
    foto_editada_em: nowIso,
    foto_editada_por: editor
  };

  if (hasOcorrencia) {
    await setDoc(ocorrenciaRef, payload, { merge: true });
  }
  await Promise.all(
    existingReports.map(({ ref }) => setDoc(ref, payload, { merge: true }).catch(() => {}))
  );

  // Se o arquivo antigo tinha outro caminho dentro de `ocorrencias/` (ex.: extensão diferente), remove-o do Storage (LGPD)
  const oldStoragePath = extractIncidentStoragePathFromUrl(oldUrl);
  if (oldStoragePath && oldStoragePath !== targetPath) {
    await deleteObject(storageRef(storage, oldStoragePath)).catch(() => {});
  }

  await evictIncidentImageCaches([oldUrl], ocorrenciaId);
  await seedIncidentImageCache(newFotoUrl, bytes, contentType);
  if (photoIndex === 0) {
    recentIncidentBase64Memory.set(ocorrenciaId, rawDataUrl);
  }
  recentIncidentBase64Memory.set(newFotoUrl, rawDataUrl);

  patchIncidentInLocalCaches(ocorrenciaId, (inc) => ({
    ...inc,
    fotoUrl: nextFotoUrl,
    fotoUrl2: nextFotoUrl2,
    fotosUrls: nextFotosUrls,
    maskedImageUrl: nextFotoUrl
  }));

  void notifyMulteiLiveDelta('denunciasPainel', 1, {
    cidade: String(params.item.cidade || ''),
    estado: String(params.item.estado || ''),
    bairro: String(params.item.bairro || ''),
    rua: String(params.item.rua || ''),
    natureza: String(params.item.natureza || 'infracao_veicular'),
    ocorrenciaId,
    action: 'revisao'
  });

  return {
    fotoUrl: nextFotoUrl,
    fotoUrl2: nextFotoUrl2,
    fotosUrls: nextFotosUrls,
    foto_editada_em: nowIso
  };
}

/**
 * Campo gravado em `estatisticas/resumo` pelo `backfillCityKeys` quando todas as `ocorrencias` já
 * possuem `cidade_key`/`estado_key`. Enquanto ele não existir, a consulta por `cidade_key` não é usada
 * (evita lista incompleta numa base parcialmente migrada: documentos novos já têm a chave, os antigos não).
 */
export const CITY_KEYS_BACKFILL_MARKER_FIELD = 'cidade_key_backfill_em' as const;

let cityKeysBackfillMarkerCache: { ready: boolean; checkedAt: number } | null = null;
const CITY_KEYS_MARKER_NEGATIVE_TTL_MS = 5 * 60 * 1000;

async function isCityKeysBackfillReady(db: Firestore): Promise<boolean> {
  if (cityKeysBackfillMarkerCache?.ready) return true;
  if (
    cityKeysBackfillMarkerCache &&
    Date.now() - cityKeysBackfillMarkerCache.checkedAt < CITY_KEYS_MARKER_NEGATIVE_TTL_MS
  ) {
    return false;
  }
  let ready = false;
  try {
    const snap = await getDoc(doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID));
    ready = Boolean(snap.exists() && snap.data()?.[CITY_KEYS_BACKFILL_MARKER_FIELD]);
  } catch {
    ready = false;
  }
  cityKeysBackfillMarkerCache = { ready, checkedAt: Date.now() };
  return ready;
}

/** Restaura as URLs de foto de um documento bruto (uso exclusivo do painel/equipe). */
function restoreStaffPhotosFromRaw(
  incident: ReportedIncident,
  data: Record<string, any>
): ReportedIncident {
  const fotoUrl = String(data.fotoUrl || data.foto || data.image || '').trim();
  const fotoUrl2 = data.fotoUrl2
    ? String(data.fotoUrl2).trim()
    : Array.isArray(data.fotosUrls) && data.fotosUrls.length > 1
      ? String(data.fotosUrls[1] || '').trim()
      : '';
  const fotosUrls =
    Array.isArray(data.fotosUrls) && data.fotosUrls.length > 0
      ? data.fotosUrls.map((u: unknown) => String(u || '').trim()).filter(Boolean)
      : [fotoUrl, fotoUrl2].filter(Boolean);
  return {
    ...incident,
    fotoUrl,
    fotoUrl2,
    fotosUrls,
    maskedImageUrl: fotoUrl,
    em_revisao_denuncia: true
  };
}

/**
 * Lista as ocorrências ativas da coleção `ocorrencias` para a aba "Denúncias" (Parcerias / Admin):
 * - Filtra exclusivamente pela cidade cadastrada do usuário (`cidade`), caso definida.
 *   Após o backfill (`backfillCityKeys`), consulta direto por `where('cidade_key', '==', ...)`;
 *   se a consulta vier vazia ou a base ainda não tiver sido migrada, cai na leitura antiga (coleção inteira).
 * - Se `center` for informado (modo "Ao meu redor"), busca ocorrências num raio de 5 km (padrão) do GPS da pessoa.
 * - `includeStaffPhotos: true` mantém as fotos das ocorrências "Em revisão de denúncia" (com
 *   `em_revisao_denuncia: true`) para a equipe do painel; o público continua sem vê-las.
 */
export async function fetchPartnerIncidentsFromFirebase(options: {
  cidade?: string;
  estado?: string;
  center?: { latitude: number; longitude: number } | null;
  radiusKm?: number;
  includeStaffPhotos?: boolean;
}): Promise<ReportedIncident[]> {
  if (isFirebaseMockEnabled()) {
    return mockFetchPartnerIncidentsFromFirebase(options);
  }
  const { db } = getFirebaseServices();
  const colRef = collection(db, OCORRENCIAS_COLLECTION);
  const targetCityKey = normalizeCityKey(options.cidade);
  const targetStateKey = normalizeState(options.estado || '').toUpperCase();
  const radiusMeters = (options.radiusKm ?? 5) * 1000;

  let docsList: Array<{ id: string; data: Record<string, any> }> = [];

  const tryLoadByCityKey = async (): Promise<boolean> => {
    if (!targetCityKey) return false;
    if (!(await isCityKeysBackfillReady(db))) return false;
    try {
      const keyedSnap = await getDocs(query(colRef, where('cidade_key', '==', targetCityKey)));
      if (keyedSnap.empty) {
        console.warn(
          '[firebaseService] Consulta por cidade_key vazia; usando leitura completa (base possivelmente sem backfill).'
        );
        return false;
      }
      keyedSnap.forEach((docSnap) => {
        docsList.push({ id: docSnap.id, data: docSnap.data() || {} });
      });
      return true;
    } catch (err: any) {
      console.warn(
        '[firebaseService] Falha na consulta por cidade_key; usando leitura completa.',
        err?.code || ''
      );
      docsList = [];
      return false;
    }
  };

  if (
    options.center &&
    Number.isFinite(options.center.latitude) &&
    Number.isFinite(options.center.longitude)
  ) {
    const queryBounds = geohashQueryBounds(
      [options.center.latitude, options.center.longitude],
      radiusMeters
    );
    const snapshots = await Promise.all(
      queryBounds.map(([startHash, endHash]) => {
        const q = query(colRef, orderBy('geohash'), startAt(startHash), endAt(endHash));
        return getDocs(q);
      })
    );
    const seen = new Set<string>();
    for (const snap of snapshots) {
      snap.forEach((docSnap) => {
        if (seen.has(docSnap.id)) return;
        seen.add(docSnap.id);
        docsList.push({ id: docSnap.id, data: docSnap.data() || {} });
      });
    }
  } else if (!(await tryLoadByCityKey())) {
    const snap = await getDocs(colRef);
    let realTransito = 0;
    let realUrbana = 0;
    let realResolvidos = 0;
    snap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      docsList.push({ id: docSnap.id, data: d });

      const lat = Number(d.latitude ?? d.lat);
      const lng = Number(d.longitude ?? d.lng ?? d.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const isAtivo =
        d.ativo !== undefined && d.ativo !== ''
          ? d.ativo === true || String(d.ativo).toLowerCase() === 'true'
          : true;
      if (!isAtivo) return;

      const isPossivelDup = Boolean(
        d.possivel_duplicidade === true ||
          String(d.possivel_duplicidade).toLowerCase() === 'true'
      );
      if (isPossivelDup) return;

      if (d.natureza === 'urbana') {
        realUrbana++;
      } else {
        realTransito++;
      }

      const fotoRes = String(d.foto_resolucao || d.fotoResolucaoUrl || d.foto_resolvido || '').trim();
      const statusResRaw = String(d.status_resolucao || '').toLowerCase();
      const resultadoRevRaw = String(
        d.resultado_revisao_resolucao || d.resultado_revisao || ''
      ).toLowerCase();
      const isImprocedente =
        statusResRaw === 'improcedente' || resultadoRevRaw === 'improcedente';
      const isRes = Boolean(
        !isImprocedente &&
          (d.resolvido === true ||
            String(d.resolvido).toLowerCase() === 'true' ||
            d.resolvido_em_validacao === true ||
            String(d.resolvido_em_validacao).toLowerCase() === 'true' ||
            statusResRaw === 'resolvido' ||
            statusResRaw === 'em_validacao' ||
            Boolean(fotoRes))
      );
      if (isRes) {
        realResolvidos++;
      }
    });

    // Sincroniza `estatisticas/resumo` apenas se houver divergência real nos contadores (evita gravações desnecessárias e nunca reduz `resolvidos` já contabilizados)
    const realTotal = realTransito + realUrbana;
    const prevCached = loadCachedStatsEntry()?.stats;
    const effectiveResolvidos = Math.max(realResolvidos, Number(prevCached?.resolvidos ?? 0));
    const hasDiffFromCache =
      !prevCached ||
      prevCached.totalGeral !== realTotal ||
      prevCached.infracoesTransito !== realTransito ||
      prevCached.mobilidadeUrbana !== realUrbana ||
      prevCached.resolvidos !== effectiveResolvidos;

    const syncedStats: MulteiStats = {
      totalGeral: realTotal,
      infracoesTransito: realTransito,
      mobilidadeUrbana: realUrbana,
      resolvidos: effectiveResolvidos,
      updatedAt: hasDiffFromCache
        ? new Date().toISOString()
        : prevCached?.updatedAt || new Date().toISOString()
    };
    saveCachedStatsEntry(syncedStats);

    if (hasDiffFromCache) {
      void (async () => {
        try {
          const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
          const currentSnap = await getDoc(statsRef);
          const cur = currentSnap.exists() ? currentSnap.data() || {} : {};
          const remoteResolvidos = Math.max(0, Number(cur.resolvidos ?? 0));
          const mergedResolvidos = Math.max(effectiveResolvidos, remoteResolvidos);
          if (mergedResolvidos !== syncedStats.resolvidos) {
            syncedStats.resolvidos = mergedResolvidos;
            saveCachedStatsEntry(syncedStats);
          }
          const differsFromRemote =
            Number(cur.totalGeral) !== realTotal ||
            Number(cur.infracoesTransito) !== realTransito ||
            Number(cur.mobilidadeUrbana) !== realUrbana ||
            Number(cur.resolvidos) !== mergedResolvidos;
          if (differsFromRemote) {
            await setDoc(
              statsRef,
              {
                ...syncedStats,
                resolvidos: mergedResolvidos
              },
              { merge: true }
            );
          }
        } catch {}
      })();
    }
  }

  const results: ReportedIncident[] = [];

  for (const item of docsList) {
    const mapped = mapDocToIncident(item.id, item.data);
    if (!mapped) continue;
    const incident =
      options.includeStaffPhotos && mapped.em_revisao_denuncia
        ? restoreStaffPhotosFromRaw(mapped, item.data)
        : mapped;
    if (incident.possivel_duplicidade) continue;

    if (targetCityKey) {
      const incCityKey = normalizeCityKey(incident.cidade);
      if (incCityKey !== targetCityKey) {
        continue;
      }
    }

    if (targetStateKey && incident.estado) {
      const incStateKey = normalizeState(incident.estado).toUpperCase();
      if (incStateKey && incStateKey !== targetStateKey) {
        continue;
      }
    }

    if (
      options.center &&
      Number.isFinite(options.center.latitude) &&
      Number.isFinite(options.center.longitude)
    ) {
      const distKm = distanceBetween(
        [options.center.latitude, options.center.longitude],
        [incident.latitude, incident.longitude]
      );
      if (distKm * 1000 > radiusMeters) {
        continue;
      }
    }

    results.push(incident);
  }

  if (
    options.center &&
    Number.isFinite(options.center.latitude) &&
    Number.isFinite(options.center.longitude)
  ) {
    const cLat = options.center.latitude;
    const cLng = options.center.longitude;
    results.sort((a, b) => {
      const dA = distanceBetween([cLat, cLng], [a.latitude, a.longitude]);
      const dB = distanceBetween([cLat, cLng], [b.latitude, b.longitude]);
      return dA - dB;
    });
  } else {
    results.sort((a, b) => {
      const timeA = new Date(a.timestamp).getTime() || 0;
      const timeB = new Date(b.timestamp).getTime() || 0;
      return timeB - timeA;
    });
  }

  return results;
}

export interface ResolveUrbanIncidentByPartnerPayload {
  ocorrenciaId: string;
  foto: string;
  descricao: string;
  resolvidoPor?: string;
  incident?: Partial<ReportedIncident>;
}

/**
 * Registra a resolução definitiva de um problema de acesso urbano (`natureza === 'urbana'`)
 * declarada por um Parceiro Municipal (ou Admin), fazendo upload da foto do "Depois" e
 * gravando diretamente no documento da coleção `ocorrencias` (`resolvido: true`, `foto_resolucao`, `descricao_resolucao`, `data_resolucao`).
 */
export async function resolveUrbanIncidentByPartnerInFirebase(
  payload: ResolveUrbanIncidentByPartnerPayload
): Promise<{
  success: boolean;
  ocorrenciaId: string;
  fotoResolucaoUrl: string;
  dataResolucao: string;
  descricaoResolucao: string;
}> {
  if (isFirebaseMockEnabled()) {
    return mockResolveUrbanIncidentByPartnerInFirebase(payload);
  }
  const ocorrenciaId = (payload.ocorrenciaId || '').trim();
  if (!ocorrenciaId) {
    throw new Error('ID da ocorrência ausente para registro de resolução.');
  }

  const descricaoResolucao = (payload.descricao || '').trim().slice(0, 300);
  if (!descricaoResolucao) {
    throw new Error('Informe a descrição da correção realizada.');
  }

  if (!payload.foto) {
    throw new Error('Envie uma nova foto comprovando que o problema de acesso urbano foi corrigido.');
  }

  const { db, storage } = getFirebaseServices();
  const ocorrenciaRef = doc(db, OCORRENCIAS_COLLECTION, ocorrenciaId);

  let alreadyCountedInStats = false;
  let existingData: Record<string, any> = {};

  try {
    const [ocSnap, resSnap, statsSnap] = await Promise.all([
      getDoc(ocorrenciaRef).catch(() => null),
      getDoc(doc(db, RESOLVIDOS_COLLECTION, ocorrenciaId)).catch(() => null),
      getDoc(doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID)).catch(() => null)
    ]);
    if (ocSnap && ocSnap.exists()) {
      existingData = ocSnap.data() || {};
    }
    const resData = resSnap && resSnap.exists() ? resSnap.data() || {} : {};
    const currentStatsResolvidos =
      statsSnap && statsSnap.exists() ? Number(statsSnap.data()?.resolvidos ?? 0) : 0;

    const wasMarkedResolved = Boolean(
      resData.contabilizado_estatisticas === true ||
        existingData.resolvido === true ||
        String(existingData.resolvido).toLowerCase() === 'true' ||
        existingData.status_resolucao === 'resolvido'
    );
    alreadyCountedInStats = wasMarkedResolved && currentStatsResolvidos > 0;
  } catch {}

  // P5: enquanto a ocorrência estiver "Em revisão de denúncia", a correção não pode ser declarada
  if (isIncidentUnderReportReview(existingData)) {
    const reviewErr = new Error(
      'Esta ocorrência está em revisão de denúncia. Aguarde a moderação para declarar a correção.'
    ) as Error & { code?: string };
    reviewErr.code = 'UNDER_REPORT_REVIEW';
    throw reviewErr;
  }

  const { bytes, contentType } = base64ToUint8Array(payload.foto);
  let fotoResolucaoUrl = '';
  const storageSuffix = `${ocorrenciaId}_${Date.now()}`;

  try {
    const primaryRef = storageRef(storage, `ocorrencias/resolvido_${storageSuffix}.webp`);
    await uploadBytes(primaryRef, bytes, {
      contentType: contentType || 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    });
    fotoResolucaoUrl = await getDownloadURL(primaryRef);
  } catch {
    const fallbackRef = storageRef(storage, `resolvidos/${storageSuffix}.webp`);
    await uploadBytes(fallbackRef, bytes, {
      contentType: contentType || 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    });
    fotoResolucaoUrl = await getDownloadURL(fallbackRef);
  }

  await seedIncidentImageCache(fotoResolucaoUrl, bytes, contentType || 'image/webp');

  const dataResolucao = new Date().toISOString();
  const resolvidoPor = (payload.resolvidoPor || '').trim();

  // 1. Grava os dados de resolução diretamente no documento da coleção `ocorrencias`
  await setDoc(
    ocorrenciaRef,
    {
      resolvido: true,
      status_resolucao: 'resolvido',
      resolvido_em_validacao: false,
      foto_resolucao: fotoResolucaoUrl,
      descricao_resolucao: descricaoResolucao,
      data_resolucao: dataResolucao,
      ...(resolvidoPor ? { resolvido_por: resolvidoPor } : {})
    },
    { merge: true }
  );

  // 2. Mantém registro espelhado na coleção `resolvidos`
  try {
    const inc = payload.incident || {};
    await setDoc(
      doc(db, RESOLVIDOS_COLLECTION, ocorrenciaId),
      {
        id: ocorrenciaId,
        ocorrenciaId,
        data: dataResolucao,
        fotoUrl: fotoResolucaoUrl,
        descricao: descricaoResolucao,
        status: 'resolvido',
        contabilizado_estatisticas: true,
        natureza: 'urbana',
        latitude: Number(existingData.latitude ?? inc.latitude ?? 0),
        longitude: Number(existingData.longitude ?? inc.longitude ?? 0),
        rua: existingData.rua || inc.rua || '',
        bairro: existingData.bairro || inc.bairro || '',
        cidade: existingData.cidade || inc.cidade || '',
        estado: existingData.estado || inc.estado || '',
        ...buildCityStateKeys(
          existingData.cidade || inc.cidade || '',
          existingData.estado || inc.estado || ''
        ),
        ocorrenciaFotoUrl: existingData.fotoUrl || inc.fotoUrl || inc.maskedImageUrl || '',
        ocorrenciaDescricao: existingData.descricao || inc.descricao || '',
        resolvido_por: resolvidoPor
      },
      { merge: true }
    );
  } catch {}

  // 3. Caso ainda não tivesse incrementado o contador de `resolvidos`, incrementa +1 em `estatisticas/resumo`
  const incMeta = payload.incident || {};
  const resolutionMeta: MulteiLiveEventMeta = {
    cidade: String(existingData.cidade || incMeta.cidade || ''),
    estado: String(existingData.estado || incMeta.estado || ''),
    bairro: String(existingData.bairro || incMeta.bairro || ''),
    rua: String(existingData.rua || incMeta.rua || ''),
    natureza: 'urbana',
    ocorrenciaId,
    action: 'nova_resolucao'
  };

  if (!alreadyCountedInStats) {
    adjustCachedStats({
      totalGeralDelta: 0,
      infracoesTransitoDelta: 0,
      mobilidadeUrbanaDelta: 0,
      resolvidosDelta: 1
    });
    try {
      const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);
      await setDoc(
        statsRef,
        {
          resolvidos: increment(1),
          updatedAt: dataResolucao
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('[firebaseService] Falha ao incrementar resolvidos em estatisticas/resumo:', err);
    }
    await notifyMulteiLiveDelta('resolvidos', 1, resolutionMeta);
  } else {
    void notifyMulteiLiveDelta('denunciasPainel', 1, resolutionMeta);
  }

  // 4. Atualiza os caches locais e regionais para que o mapa exiba imediatamente o pino verde com check e Antes/Depois
  if (typeof window !== 'undefined') {
    const applyPatch = (item: ReportedIncident): ReportedIncident =>
      item.id === ocorrenciaId
        ? {
            ...item,
            resolvido: true,
            status_resolucao: 'resolvido',
            resolvido_em_validacao: false,
            foto_resolucao: fotoResolucaoUrl,
            descricao_resolucao: descricaoResolucao,
            data_resolucao: dataResolucao,
            resolvido_por: resolvidoPor
          }
        : item;

    try {
      const cached = loadIncidentsFromLocalCache().map(applyPatch);
      localStorage.setItem('multei_cached_incidents', JSON.stringify(cached));
    } catch {}

    try {
      const entries = loadRegionCacheEntries().map((entry) => ({
        ...entry,
        incidents: (entry.incidents || []).map(applyPatch)
      }));
      saveRegionCacheEntries(entries);
    } catch {}
  }

  return {
    success: true,
    ocorrenciaId,
    fotoResolucaoUrl,
    dataResolucao,
    descricaoResolucao
  };
}

export type ResolutionReviewDecision = 'procedente' | 'improcedente';

export interface ResolvedIncidentPanelItem {
  id: string;
  ocorrenciaId: string;
  data: string;
  ocorrenciaData?: string;
  fotoUrl: string;
  descricao: string;
  ocorrenciaFotoUrl: string;
  ocorrenciaDescricao: string;
  status: string;
  natureza: string;
  latitude: number;
  longitude: number;
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;
  revisada: boolean;
  resultado_revisao?: ResolutionReviewDecision | '';
  data_revisao?: string;
  revisado_por?: string;
  observacao_admin?: string;
  resolvido_por?: string;
}

/**
 * Lista os registros da coleção `resolvidos` para análise de resolução no painel (Admin e Parcerias).
 * Caso faltem dados da ocorrência original (foto do antes, descrição inicial ou endereço), hidrata a partir de `ocorrencias`.
 */
export async function fetchResolvedIncidentsForPanel(options?: {
  cidade?: string;
  estado?: string;
}): Promise<ResolvedIncidentPanelItem[]> {
  if (isFirebaseMockEnabled()) {
    return mockFetchResolvedIncidentsForPanel(options);
  }
  const { db } = getFirebaseServices();
  const snap = await getDocs(collection(db, RESOLVIDOS_COLLECTION));

  const items: ResolvedIncidentPanelItem[] = [];

  snap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const id = String(docSnap.id || d.id || '').trim();
    const ocorrenciaId = String(d.ocorrenciaId || id).trim();
    const statusRaw = String(d.status || 'pendente').trim().toLowerCase();

    let revisada = Boolean(d.revisada === true);
    let resultadoRevisao: ResolutionReviewDecision | '' = '';

    if (d.resultado_revisao === 'procedente' || d.resultado_revisao === 'improcedente') {
      resultadoRevisao = d.resultado_revisao;
      revisada = true;
    } else if (statusRaw === 'procedente' || statusRaw === 'resolvido') {
      resultadoRevisao = 'procedente';
      revisada = true;
    } else if (statusRaw === 'improcedente') {
      resultadoRevisao = 'improcedente';
      revisada = true;
    }

    items.push({
      id,
      ocorrenciaId,
      data: String(d.data || new Date().toISOString()),
      ocorrenciaData: d.ocorrenciaData ? String(d.ocorrenciaData) : undefined,
      fotoUrl: String(d.fotoUrl || d.foto_resolucao || d.foto || '').trim(),
      descricao: String(d.descricao || d.descricao_resolucao || '').trim(),
      ocorrenciaFotoUrl: String(d.ocorrenciaFotoUrl || '').trim(),
      ocorrenciaDescricao: String(d.ocorrenciaDescricao || '').trim(),
      status: statusRaw,
      natureza: String(d.natureza || 'urbana').trim(),
      latitude: Number(d.latitude ?? d.lat ?? 0),
      longitude: Number(d.longitude ?? d.lng ?? d.lon ?? 0),
      rua: String(d.rua || '').trim(),
      bairro: String(d.bairro || '').trim(),
      cidade: String(d.cidade || '').trim(),
      estado: String(d.estado || '').trim(),
      revisada,
      resultado_revisao: resultadoRevisao,
      data_revisao: d.data_revisao ? String(d.data_revisao) : undefined,
      revisado_por: d.revisado_por ? String(d.revisado_por) : undefined,
      observacao_admin: d.observacao_admin ? String(d.observacao_admin) : undefined,
      resolvido_por: d.resolvido_por ? String(d.resolvido_por) : undefined
    });
  });

  // Hidrata dados da ocorrência original em `ocorrencias` se necessário
  await Promise.all(
    items.map(async (item) => {
      if (!item.ocorrenciaId) return;
      const needsHydration =
        !item.ocorrenciaFotoUrl ||
        !item.ocorrenciaDescricao ||
        !item.ocorrenciaData ||
        !item.cidade ||
        !item.latitude;
      if (!needsHydration) return;

      try {
        const ocSnap = await getDoc(doc(db, OCORRENCIAS_COLLECTION, item.ocorrenciaId));
        if (ocSnap.exists()) {
          const oc = ocSnap.data() || {};
          if (!item.ocorrenciaFotoUrl) {
            item.ocorrenciaFotoUrl = String(oc.fotoUrl || oc.foto || oc.image || '').trim();
          }
          if (!item.ocorrenciaDescricao && oc.descricao) {
            item.ocorrenciaDescricao = String(oc.descricao).trim();
          }
          if (!item.ocorrenciaData && oc.data) {
            item.ocorrenciaData = String(oc.data);
          }
          if (!item.rua && oc.rua) item.rua = String(oc.rua).trim();
          if (!item.bairro && oc.bairro) item.bairro = String(oc.bairro).trim();
          if (!item.cidade && oc.cidade) item.cidade = String(oc.cidade).trim();
          if (!item.estado && oc.estado) item.estado = String(oc.estado).trim();
          if (!item.latitude && (oc.latitude ?? oc.lat)) {
            item.latitude = Number(oc.latitude ?? oc.lat ?? 0);
          }
          if (!item.longitude && (oc.longitude ?? oc.lng ?? oc.lon)) {
            item.longitude = Number(oc.longitude ?? oc.lng ?? oc.lon ?? 0);
          }
        }
      } catch {}
    })
  );

  const normalizeText = (val?: string) =>
    String(val || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();

  const filterCity = normalizeText(options?.cidade);
  const filterUf = String(options?.estado || '').trim().toUpperCase();

  const filtered = items.filter((item) => {
    if (filterCity && normalizeText(item.cidade) !== filterCity) {
      return false;
    }
    if (filterUf) {
      const itemUf = String(item.estado || '').trim().toUpperCase();
      if (itemUf && itemUf !== filterUf) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const timeA = new Date(a.data).getTime() || 0;
    const timeB = new Date(b.data).getTime() || 0;
    return timeB - timeA;
  });

  return filtered;
}

/**
 * Avalia um item da coleção `resolvidos` como `procedente` (confirma a resolução e ativa o pino verde no mapa)
 * ou `improcedente` (rejeita a resolução, restaura a ocorrência para não resolvida e ajusta a contagem de resolvidos).
 */
export async function reviewResolvedIncidentInFirebase(params: {
  item: ResolvedIncidentPanelItem;
  decision: ResolutionReviewDecision;
  observacaoAdmin?: string;
  reviewerEmail?: string;
}): Promise<ResolvedIncidentPanelItem> {
  if (isFirebaseMockEnabled()) {
    return mockReviewResolvedIncidentInFirebase(params);
  }
  const { item, decision, observacaoAdmin = '', reviewerEmail = '' } = params;
  const docId = (item.id || item.ocorrenciaId || '').trim();
  const ocorrenciaId = (item.ocorrenciaId || item.id || '').trim();

  if (!docId) {
    throw new Error('ID do registro de resolução inválido.');
  }

  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const isProcedente = decision === 'procedente';
  const nextStatus = isProcedente ? 'procedente' : 'improcedente';

  const resolvidoRef = doc(db, RESOLVIDOS_COLLECTION, docId);
  const statsRef = doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID);

  // Verifica no Firestore se o registro já havia sido efetivamente contabilizado em `estatisticas/resumo.resolvidos`
  let wasCountedAsResolved = false;
  let currentStatsResolvidos = 0;
  try {
    const [resSnap, statsSnap] = await Promise.all([
      getDoc(resolvidoRef).catch(() => null),
      getDoc(statsRef).catch(() => null)
    ]);
    const resData = resSnap && resSnap.exists() ? resSnap.data() || {} : {};
    currentStatsResolvidos =
      statsSnap && statsSnap.exists() ? Math.max(0, Number(statsSnap.data()?.resolvidos ?? 0)) : 0;

    const prevStatus = String(resData.status || item.status || '').toLowerCase();
    const prevResult = String(
      resData.resultado_revisao || item.resultado_revisao || ''
    ).toLowerCase();
    const wasExplicitlyImprocedente =
      prevStatus === 'improcedente' || prevResult === 'improcedente';

    wasCountedAsResolved = Boolean(
      !wasExplicitlyImprocedente &&
        currentStatsResolvidos > 0 &&
        (resData.contabilizado_estatisticas === true ||
          prevStatus === 'procedente' ||
          prevStatus === 'resolvido' ||
          prevResult === 'procedente')
    );
  } catch {}

  // 1. Atualiza o documento na coleção `resolvidos`
  await setDoc(
    resolvidoRef,
    {
      id: docId,
      ocorrenciaId,
      status: nextStatus,
      revisada: true,
      resultado_revisao: decision,
      contabilizado_estatisticas: isProcedente,
      data_revisao: nowIso,
      revisado_por: reviewerEmail,
      observacao_admin: observacaoAdmin.trim()
    },
    { merge: true }
  );

  // 2. Sincroniza o documento correspondente na coleção `ocorrencias`
  if (ocorrenciaId) {
    const ocorrenciaRef = doc(db, OCORRENCIAS_COLLECTION, ocorrenciaId);
    try {
      if (isProcedente) {
        await setDoc(
          ocorrenciaRef,
          {
            resolvido: true,
            status_resolucao: 'resolvido',
            resolvido_em_validacao: false,
            foto_resolucao: item.fotoUrl,
            descricao_resolucao: item.descricao,
            data_resolucao: item.data || nowIso,
            resolvido_por: reviewerEmail || item.resolvido_por || 'Comunidade Multei',
            revisada_resolucao: true,
            resultado_revisao_resolucao: 'procedente',
            data_revisao_resolucao: nowIso
          },
          { merge: true }
        );
      } else {
        await setDoc(
          ocorrenciaRef,
          {
            resolvido: false,
            status_resolucao: 'improcedente',
            resolvido_em_validacao: false,
            foto_resolucao: '',
            descricao_resolucao: '',
            data_resolucao: '',
            revisada_resolucao: true,
            resultado_revisao_resolucao: 'improcedente',
            data_revisao_resolucao: nowIso
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('[firebaseService] Aviso ao sincronizar ocorrencia na revisão de resolução:', err);
    }
  }

  // 3. Atualiza caches locais e regionais para refletir imediatamente no mapa e na aba Denúncias
  if (typeof window !== 'undefined' && ocorrenciaId) {
    const applyResolutionPatch = (inc: ReportedIncident): ReportedIncident => {
      if (inc.id !== ocorrenciaId) return inc;
      if (isProcedente) {
        return {
          ...inc,
          resolvido: true,
          status_resolucao: 'resolvido',
          resolvido_em_validacao: false,
          foto_resolucao: item.fotoUrl,
          descricao_resolucao: item.descricao,
          data_resolucao: item.data || nowIso,
          resolvido_por: reviewerEmail || item.resolvido_por || 'Comunidade Multei'
        };
      }
      return {
        ...inc,
        resolvido: false,
        status_resolucao: 'improcedente',
        resolvido_em_validacao: false,
        foto_resolucao: '',
        descricao_resolucao: '',
        data_resolucao: ''
      };
    };

    try {
      const cached = loadIncidentsFromLocalCache().map(applyResolutionPatch);
      localStorage.setItem('multei_cached_incidents', JSON.stringify(cached));
    } catch {}

    try {
      const entries = loadRegionCacheEntries().map((entry) => ({
        ...entry,
        incidents: (entry.incidents || []).map(applyResolutionPatch)
      }));
      saveRegionCacheEntries(entries);
    } catch {}
  }

  // 4. Ajusta estatísticas (`estatisticas/resumo.resolvidos`) conforme transição de status
  const resolutionMeta: MulteiLiveEventMeta = {
    cidade: String(item.cidade || ''),
    estado: String(item.estado || ''),
    bairro: String(item.bairro || ''),
    rua: String(item.rua || ''),
    natureza: 'urbana',
    ocorrenciaId,
    action: 'revisao'
  };

  if (wasCountedAsResolved && !isProcedente) {
    adjustCachedStats({
      totalGeralDelta: 0,
      infracoesTransitoDelta: 0,
      mobilidadeUrbanaDelta: 0,
      resolvidosDelta: -1
    });
    if (currentStatsResolvidos > 0) {
      try {
        await setDoc(
          statsRef,
          {
            resolvidos: increment(-1),
            updatedAt: nowIso
          },
          { merge: true }
        );
      } catch {}
    }
    await notifyMulteiLiveDelta('resolvidos', -1, resolutionMeta);
  } else if (!wasCountedAsResolved && isProcedente) {
    adjustCachedStats({
      totalGeralDelta: 0,
      infracoesTransitoDelta: 0,
      mobilidadeUrbanaDelta: 0,
      resolvidosDelta: 1
    });
    try {
      await setDoc(
        statsRef,
        {
          resolvidos: increment(1),
          updatedAt: nowIso
        },
        { merge: true }
      );
    } catch {}
    await notifyMulteiLiveDelta('resolvidos', 1, resolutionMeta);
  }

  void notifyMulteiLiveDelta('denunciasPainel', 1, resolutionMeta);

  // Recalcula o total a partir das decisões registradas: corrige qualquer desvio do contador
  // incremental (ex.: correção rejeitada que continuava contando como resolvida).
  try {
    await recalculateAndSyncMulteiStats(true);
  } catch (recalcErr) {
    console.warn('[firebaseService] Aviso ao recalcular estatísticas após revisão de resolução:', recalcErr);
  }

  return {
    ...item,
    status: nextStatus,
    revisada: true,
    resultado_revisao: decision,
    data_revisao: nowIso,
    revisado_por: reviewerEmail,
    observacao_admin: observacaoAdmin.trim()
  };
}

// ============================================================================
// CHAVES DE CIDADE/ESTADO (BACKFILL) E TEMPO REAL DO PAINEL
// ============================================================================

export type CityKeysBackfillCollection = 'ocorrencias' | 'resolvidos' | 'reportadas';

export interface CityKeysBackfillProgress {
  collection: CityKeysBackfillCollection;
  /** Documentos lidos até agora (acumulado em todas as coleções). */
  scanned: number;
  /** Documentos atualizados até agora (acumulado em todas as coleções). */
  updated: number;
}

const CITY_KEYS_BACKFILL_BATCH_SIZE = 400;

function readExplicitAdminRole(rawDoc: Record<string, any>): boolean {
  const d: Record<string, any> = {};
  for (const [k, v] of Object.entries(rawDoc || {})) {
    d[k.trim().toLowerCase()] = v;
  }
  if (d.ativo === false || String(d.ativo).trim().toLowerCase() === 'false') return false;
  const rawRole = String(d.role ?? d.tipo ?? d.cargo ?? d.perfil ?? '').trim().toLowerCase();
  return rawRole === 'admin';
}

/**
 * Garante que o usuário atual é admin ativo do painel. Fail-closed: exige sessão válida, perfil `admin`
 * e um documento em `usuarios` com `role: 'admin'` explícito (o fallback "admin por padrão" do
 * `resolveMulteiPanelUserProfile` não é suficiente aqui).
 */
async function assertCurrentUserIsExplicitPanelAdmin(): Promise<User> {
  const denied = () => {
    const err = new Error('Ação permitida apenas para administradores.') as Error & { code?: string };
    err.code = 'PERMISSION_DENIED';
    return err;
  };
  const { db, auth } = getFirebaseServices();
  const user = auth.currentUser;
  if (!user || getPanelSessionRemainingMs(user) <= 0) throw denied();

  let profile: MulteiPanelUserProfile | null = null;
  try {
    profile = await resolveMulteiPanelUserProfile(user, { forceRefresh: true });
  } catch {
    throw denied();
  }
  if (!profile || profile.role !== 'admin' || profile.ativo === false) throw denied();

  try {
    const direct = await getDoc(doc(db, USUARIOS_COLLECTION, user.uid));
    if (direct.exists()) {
      if (readExplicitAdminRole(direct.data() || {})) return user;
      throw denied();
    }
    const email = (user.email || '').trim().toLowerCase();
    if (!email) throw denied();
    const byEmail = await getDocs(
      query(collection(db, USUARIOS_COLLECTION), where('email', '==', email), limit(5))
    );
    if (!byEmail.empty && byEmail.docs.every((d) => readExplicitAdminRole(d.data() || {}))) {
      return user;
    }
  } catch {
    throw denied();
  }
  throw denied();
}

/**
 * Preenche `cidade_key`/`estado_key` em `ocorrencias`, `resolvidos` e `reportadas` (somente admin).
 * - Lê em páginas ordenadas por ID e grava com `writeBatch` (até 400 documentos por lote).
 * - Idempotente: só atualiza documentos cuja chave está ausente ou diferente da calculada.
 * - Ao terminar sem erros, grava o marcador `estatisticas/resumo.cidade_key_backfill_em`, que libera a
 *   consulta por `cidade_key` em `fetchPartnerIncidentsFromFirebase`.
 */
export async function backfillCityKeys(options?: {
  onProgress?: (progress: CityKeysBackfillProgress) => void;
}): Promise<{ updated: number; scanned: number }> {
  if (isFirebaseMockEnabled()) {
    return mockBackfillCityKeys(options);
  }
  await assertCurrentUserIsExplicitPanelAdmin();
  const { db } = getFirebaseServices();

  const collections: CityKeysBackfillCollection[] = [
    OCORRENCIAS_COLLECTION,
    RESOLVIDOS_COLLECTION,
    REPORTADAS_COLLECTION
  ] as CityKeysBackfillCollection[];
  let scanned = 0;
  let updated = 0;

  const emit = (collectionName: CityKeysBackfillCollection) => {
    try {
      options?.onProgress?.({ collection: collectionName, scanned, updated });
    } catch {}
  };

  for (const colName of collections) {
    let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
    emit(colName);
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const constraints: QueryConstraint[] = [orderBy(documentId())];
      if (lastDoc) constraints.push(startAfter(lastDoc));
      constraints.push(limit(CITY_KEYS_BACKFILL_BATCH_SIZE));
      const page = await getDocs(query(collection(db, colName), ...constraints));
      if (page.empty) break;

      const batch = writeBatch(db);
      let pendingWrites = 0;
      page.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const keys = buildCityStateKeys(d.cidade, d.estado);
        if (d.cidade_key !== keys.cidade_key || d.estado_key !== keys.estado_key) {
          batch.update(docSnap.ref, keys);
          pendingWrites++;
        }
      });
      if (pendingWrites > 0) {
        await batch.commit();
      }
      scanned += page.size;
      updated += pendingWrites;
      emit(colName);

      if (page.size < CITY_KEYS_BACKFILL_BATCH_SIZE) break;
      lastDoc = page.docs[page.docs.length - 1] || null;
      if (!lastDoc) break;
    }
  }

  try {
    await setDoc(
      doc(db, ESTATISTICAS_COLLECTION, ESTATISTICAS_DOC_ID),
      { [CITY_KEYS_BACKFILL_MARKER_FIELD]: new Date().toISOString() },
      { merge: true }
    );
    cityKeysBackfillMarkerCache = { ready: true, checkedAt: Date.now() };
  } catch (markerErr: any) {
    console.warn('[firebaseService] Backfill concluído, mas o marcador não foi gravado.', markerErr?.code || '');
  }

  return { updated, scanned };
}

export type PanelChangeCollection = 'ocorrencias' | 'reportadas' | 'resolvidos';

export interface PanelChangeEvent {
  collection: PanelChangeCollection;
  type: 'added' | 'modified' | 'removed';
  id: string;
  data?: any;
}

export interface SubscribePanelChangesOptions {
  role: 'admin' | 'parceria' | 'parceria_estabelecimento';
  /** Chave normalizada da cidade (`normalizeCityKey`). Obrigatória para `parceria`. */
  cidadeKey?: string;
  /** ID do estabelecimento parceiro. Obrigatório para `parceria_estabelecimento`. */
  estabelecimentoId?: string;
  /** ISO da abertura do painel: só documentos com data >= este valor geram eventos. */
  sinceIso: string;
}

/**
 * Tempo real do painel (só sinaliza mudanças; a UI faz o refresh silencioso com debounce).
 * Usa `onSnapshot` restrito a documentos com data >= `sinceIso` para minimizar leituras:
 * - parceria: `ocorrencias` (`cidade_key` + `data`, e `cidade_key` + `data_revisao_denuncia`)
 *   e `resolvidos` (`cidade_key` + `data`);
 * - admin: `reportadas` (`ultima_data_report`) e `resolvidos` (`data`); com `cidadeKey`, também `ocorrencias` da cidade.
 * O primeiro snapshot de cada consulta é ignorado. Erros (ex.: permissão) são registrados uma única vez, sem lançar.
 */
export function subscribePanelChanges(
  options: SubscribePanelChangesOptions,
  onChange: (evt: PanelChangeEvent) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  if (isFirebaseMockEnabled()) {
    return mockSubscribePanelChanges(options, onChange);
  }

  const sinceIso = String(options?.sinceIso || '').trim();
  if (!sinceIso || Number.isNaN(new Date(sinceIso).getTime())) {
    console.warn('[firebaseService] subscribePanelChanges: sinceIso inválido; tempo real desativado.');
    return () => {};
  }
  const cidadeKey = normalizeCityKey(options?.cidadeKey);
  const estabelecimentoId = String(options?.estabelecimentoId || '').trim();
  const role =
    options?.role === 'admin'
      ? 'admin'
      : options?.role === 'parceria_estabelecimento'
        ? 'parceria_estabelecimento'
        : 'parceria';

  let db: Firestore;
  try {
    db = getFirebaseServices().db;
  } catch {
    return () => {};
  }

  let loggedError = false;
  let stopped = false;
  const unsubs: Array<() => void> = [];

  const listen = (collectionName: PanelChangeCollection, constraints: QueryConstraint[]) => {
    let isInitial = true;
    try {
      const unsub = onSnapshot(
        query(collection(db, collectionName), ...constraints),
        (snap) => {
          if (stopped) return;
          if (isInitial) {
            isInitial = false;
            return;
          }
          snap.docChanges().forEach((change) => {
            try {
              onChange({
                collection: collectionName,
                type: change.type,
                id: change.doc.id,
                data: change.type === 'removed' ? undefined : change.doc.data()
              });
            } catch {}
          });
        },
        (err: any) => {
          if (!loggedError) {
            loggedError = true;
            console.warn(
              '[firebaseService] Tempo real do painel indisponível; use a atualização manual.',
              err?.code || ''
            );
          }
        }
      );
      unsubs.push(unsub);
    } catch (err: any) {
      if (!loggedError) {
        loggedError = true;
        console.warn('[firebaseService] Falha ao iniciar o tempo real do painel.', err?.code || '');
      }
    }
  };

  if (role === 'parceria_estabelecimento') {
    if (!estabelecimentoId) {
      return () => {};
    }
    listen(OCORRENCIAS_COLLECTION, [
      where('estabelecimento_id', '==', estabelecimentoId),
      where('data', '>=', sinceIso)
    ]);
  } else if (role === 'parceria') {
    if (!cidadeKey) {
      console.warn('[firebaseService] subscribePanelChanges: parceria sem cidadeKey; tempo real desativado.');
      return () => {};
    }
    listen(OCORRENCIAS_COLLECTION, [where('cidade_key', '==', cidadeKey), where('data', '>=', sinceIso)]);
    listen(OCORRENCIAS_COLLECTION, [
      where('cidade_key', '==', cidadeKey),
      where(REPORT_REVIEW_DATE_FIELD, '>=', sinceIso)
    ]);
    listen(RESOLVIDOS_COLLECTION, [where('cidade_key', '==', cidadeKey), where('data', '>=', sinceIso)]);
  } else {
    listen(REPORTADAS_COLLECTION, [where('ultima_data_report', '>=', sinceIso)]);
    listen(RESOLVIDOS_COLLECTION, [where('data', '>=', sinceIso)]);
    if (cidadeKey) {
      listen(OCORRENCIAS_COLLECTION, [where('cidade_key', '==', cidadeKey), where('data', '>=', sinceIso)]);
    }
  }

  return () => {
    stopped = true;
    for (const unsub of unsubs.splice(0)) {
      try {
        unsub();
      } catch {}
    }
  };
}

// ============================================================================
// PUBLICAÇÕES INSTAGRAM (EXCLUSIVO ADMIN — FASE 1 POR CIDADE & FASE 2 RELATÓRIO)
// ============================================================================

export const MULTEI_CITY_SOCIALS_COLLECTION = 'multei_city_socials';
export const MULTEI_INSTAGRAM_POSTS_COLLECTION = 'multei_instagram_posts';

export interface MulteiCitySocialProfile {
  id: string;
  cidade: string;
  estado: string;
  instagramPrefeitura: string;
  instagramTransito?: string;
  prefeituraName?: string;
  prefeituraFollowers?: number;
  prefeituraPicUrl?: string;
  transitoName?: string;
  verificadoPorAdmin: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export interface InstagramDraftCandidateItem {
  id: string;
  ocorrenciaId: string;
  category: 'resolvido' | 'transito' | 'mobilidade';
  cidade: string;
  estado: string;
  rua: string;
  bairro: string;
  natureza: string;
  verificacao: string;
  photoUrl: string;
  secondaryPhotoUrl?: string;
  resolvedPhotoUrl?: string;
  timestampMs: number;
}

export interface InstagramPublishedPostRecord {
  id: string;
  dateKey: string;
  mode: 'city_daily' | 'city_story' | 'general_report' | 'general_report_story';
  cidade?: string;
  estado?: string;
  itemIds: string[];
  instagramMediaId: string;
  permalink: string;
  caption: string;
  publishedAt: string;
  publishedBy: string;
}

export interface InstagramDailyCityDraft {
  cityKey: string;
  cidade: string;
  estado: string;
  dateKey: string;
  selectedItems: InstagramDraftCandidateItem[];
  poolResolvidos: InstagramDraftCandidateItem[];
  poolTransito: InstagramDraftCandidateItem[];
  poolMobilidade: InstagramDraftCandidateItem[];
  totalDia: number;
  resolvidosDia: number;
  transitoDia: number;
  mobilidadeDia: number;
  bairrosDia: string[];
  citySocial: MulteiCitySocialProfile | null;
  publishedTodayPosts: InstagramPublishedPostRecord[];
}

export interface InstagramPeriodReportData {
  totalGeral: number;
  cidadesCount: number;
  infracoesTransito: number;
  mobilidadeUrbana: number;
  resolvidos: number;
  topCities: string[];
}

const mockCitySocialsMemory = new Map<string, MulteiCitySocialProfile>();
const mockInstagramPostsMemory: InstagramPublishedPostRecord[] = [];

const brazilDateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

export function getBrazilDateKey(input: number | string | Date = Date.now()): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    return brazilDateKeyFormatter.format(new Date());
  }
  return brazilDateKeyFormatter.format(d);
}

export function buildMulteiCitySocialDocId(cidade: string, estado: string): string {
  const uf = String(estado || 'BR')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 2) || 'BR';
  const slug = String(cidade || 'cidade')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${uf}_${slug || 'cidade'}`;
}

function parseFlexibleDocTimestampMs(raw: any): number {
  if (!raw) return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw?.toMillis === 'function') {
    const ms = Number(raw.toMillis());
    if (Number.isFinite(ms)) return ms;
  }
  if (typeof raw?.seconds === 'number') {
    return raw.seconds * 1000;
  }
  const str = String(raw).trim();
  if (!str) return 0;

  const brMatch = str.match(
    /^(\d{2})\/(\d{2})\/(\d{4})(?:[,\s]+(\d{2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (brMatch) {
    const [, dd, mm, yyyy, hh = '12', min = '00', ss = '00'] = brMatch;
    const parsed = new Date(`${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}-03:00`).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }

  const direct = new Date(str).getTime();
  return Number.isFinite(direct) ? direct : 0;
}

function secureRandomUint32(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0];
  }
  return Date.now() >>> 0;
}

function secureShuffleCopy<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = secureRandomUint32() % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function generateSecureHexToken(byteLen = 8): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(byteLen);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return String(Date.now());
}

export async function getCurrentMulteiAdminIdToken(): Promise<string> {
  if (isFirebaseMockEnabled()) {
    return 'mock-admin-token';
  }
  const { auth } = getFirebaseServices();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sessão administrativa expirada. Faça login novamente no painel.');
  }
  return await user.getIdToken();
}

/**
 * "Me avise quando resolver": envia ao Storage o cartão de compartilhamento (antes e depois) que vai
 * no e-mail "Resolução de ocorrência". Nome aleatório e imprevisível; só JPEG até 3 MB.
 * Retorna a URL de download ('' no modo mock ou em caso de falha; o e-mail sai sem a imagem).
 */
export async function uploadResolutionShareCard(file: Blob, ocorrenciaId: string): Promise<string> {
  if (isFirebaseMockEnabled()) return '';
  if (!file || file.type !== 'image/jpeg' || file.size <= 0 || file.size > 3 * 1024 * 1024) return '';
  const safeId = String(ocorrenciaId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'ocorrencia';
  const fileName = `${safeId}_${generateSecureHexToken(12)}.jpg`;
  const { storage } = getFirebaseServices();
  const meta = { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000, immutable' };
  try {
    const primaryRef = storageRef(storage, `share_cards/${fileName}`);
    await uploadBytes(primaryRef, file, meta);
    return await getDownloadURL(primaryRef);
  } catch {
    try {
      const fallbackRef = storageRef(storage, `ocorrencias/share_card_${fileName}`);
      await uploadBytes(fallbackRef, file, meta);
      return await getDownloadURL(fallbackRef);
    } catch {
      return '';
    }
  }
}

export async function saveMulteiCitySocialProfile(input: {
  cidade: string;
  estado: string;
  instagramPrefeitura: string;
  instagramTransito?: string;
  prefeituraName?: string;
  prefeituraFollowers?: number;
  prefeituraPicUrl?: string;
  transitoName?: string;
  updatedBy?: string;
}): Promise<MulteiCitySocialProfile> {
  const docId = buildMulteiCitySocialDocId(input.cidade, input.estado);
  const cleanPref = String(input.instagramPrefeitura || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  const cleanTransito = String(input.instagramTransito || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();

  const record: MulteiCitySocialProfile = {
    id: docId,
    cidade: String(input.cidade || '').trim(),
    estado: String(input.estado || '').trim().toUpperCase(),
    instagramPrefeitura: cleanPref,
    instagramTransito: cleanTransito || undefined,
    prefeituraName: input.prefeituraName ? String(input.prefeituraName).trim() : undefined,
    prefeituraFollowers:
      typeof input.prefeituraFollowers === 'number' ? input.prefeituraFollowers : undefined,
    prefeituraPicUrl: input.prefeituraPicUrl ? String(input.prefeituraPicUrl).trim() : undefined,
    transitoName: input.transitoName ? String(input.transitoName).trim() : undefined,
    verificadoPorAdmin: true,
    updatedAt: new Date().toISOString(),
    updatedBy: input.updatedBy ? String(input.updatedBy).trim() : undefined
  };

  if (isFirebaseMockEnabled()) {
    mockCitySocialsMemory.set(docId, record);
    return record;
  }

  const { db } = getFirebaseServices();
  const payload: Record<string, any> = {
    id: record.id,
    cidade: record.cidade,
    estado: record.estado,
    instagramPrefeitura: record.instagramPrefeitura,
    instagramTransito: record.instagramTransito || '',
    verificadoPorAdmin: true,
    updatedAt: record.updatedAt
  };
  if (record.prefeituraName !== undefined) payload.prefeituraName = record.prefeituraName;
  if (record.prefeituraFollowers !== undefined) {
    payload.prefeituraFollowers = record.prefeituraFollowers;
  }
  if (record.prefeituraPicUrl !== undefined) payload.prefeituraPicUrl = record.prefeituraPicUrl;
  if (record.transitoName !== undefined) payload.transitoName = record.transitoName;
  if (record.updatedBy !== undefined) payload.updatedBy = record.updatedBy;

  await setDoc(doc(db, MULTEI_CITY_SOCIALS_COLLECTION, docId), payload, { merge: true });
  return record;
}

export async function saveMulteiInstagramPublishedPost(input: {
  dateKey: string;
  mode: 'city_daily' | 'city_story' | 'general_report' | 'general_report_story';
  cidade?: string;
  estado?: string;
  itemIds: string[];
  instagramMediaId: string;
  permalink: string;
  caption: string;
  publishedBy: string;
}): Promise<InstagramPublishedPostRecord> {
  const publishedAt = new Date().toISOString();

  if (isFirebaseMockEnabled()) {
    const rec: InstagramPublishedPostRecord = {
      id: `mock_ig_${generateSecureHexToken(6)}`,
      dateKey: input.dateKey,
      mode: input.mode,
      cidade: input.cidade,
      estado: input.estado,
      itemIds: [...input.itemIds],
      instagramMediaId: input.instagramMediaId,
      permalink: input.permalink,
      caption: input.caption,
      publishedAt,
      publishedBy: input.publishedBy
    };
    mockInstagramPostsMemory.unshift(rec);
    return rec;
  }

  const { db } = getFirebaseServices();
  const newRef = doc(collection(db, MULTEI_INSTAGRAM_POSTS_COLLECTION));
  const record: InstagramPublishedPostRecord = {
    id: newRef.id,
    dateKey: input.dateKey,
    mode: input.mode,
    cidade: input.cidade || '',
    estado: input.estado || '',
    itemIds: [...input.itemIds],
    instagramMediaId: input.instagramMediaId,
    permalink: input.permalink,
    caption: input.caption,
    publishedAt,
    publishedBy: input.publishedBy
  };

  await setDoc(newRef, record);
  return record;
}

export async function uploadTemporaryInstagramStagingSlides(
  files: File[],
  slugPrefix: string
): Promise<{ downloadUrls: string[]; storagePaths: string[] }> {
  const cleanSlug = String(slugPrefix || 'post')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .slice(0, 40);

  const dateKey = getBrazilDateKey();
  const batchToken = generateSecureHexToken(8);
  const { storage } = getFirebaseServices();

  const downloadUrls: string[] = [];
  const storagePaths: string[] = [];

  for (let i = 0; i < files.length; i++) {
    const fileSuffix = `${dateKey}_${cleanSlug}_${batchToken}_${i + 1}.jpg`;
    const primaryPath = `instagram_staging/ig_${fileSuffix}`;
    const fallbackPath = `ocorrencias/ig_temp_${fileSuffix}`;

    try {
      const primaryRef = storageRef(storage, primaryPath);
      await uploadBytes(primaryRef, files[i], {
        contentType: 'image/jpeg',
        cacheControl: 'public, max-age=3600'
      });
      const url = await getDownloadURL(primaryRef);
      storagePaths.push(primaryPath);
      downloadUrls.push(url);
    } catch {
      const fallbackRef = storageRef(storage, fallbackPath);
      await uploadBytes(fallbackRef, files[i], {
        contentType: 'image/jpeg',
        cacheControl: 'public, max-age=3600'
      });
      const url = await getDownloadURL(fallbackRef);
      storagePaths.push(fallbackPath);
      downloadUrls.push(url);
    }
  }

  return { downloadUrls, storagePaths };
}

export async function deleteTemporaryInstagramStagingSlides(
  storagePaths: string[]
): Promise<void> {
  if (!Array.isArray(storagePaths) || storagePaths.length === 0) return;

  try {
    const { storage } = getFirebaseServices();
    await Promise.allSettled(
      storagePaths.map((p) => {
        if (
          !p ||
          (!p.startsWith('instagram_staging/') && !p.startsWith('ocorrencias/ig_temp_'))
        ) {
          return Promise.resolve();
        }
        return deleteObject(storageRef(storage, p));
      })
    );
  } catch {}
}

/**
 * Monta os rascunhos diários por cidade para a janela de hoje (`00:00:00` até `23:59:59`, horário de Brasília),
 * com prioridade: até 3 Problemas Resolvidos -> até 3 Infrações de Trânsito -> até 3 Mobilidade Urbana.
 */
export async function fetchInstagramDailyDraftsForAdmin(): Promise<{
  todayDateKey: string;
  drafts: InstagramDailyCityDraft[];
}> {
  const todayDateKey = getBrazilDateKey();

  if (isFirebaseMockEnabled()) {
    const [partnerList, resolvedList, reportList] = await Promise.all([
      mockFetchPartnerIncidentsFromFirebase({}),
      mockFetchResolvedIncidentsForPanel(),
      mockFetchReportedIncidentsForPanel()
    ]);

    const pendingReportIds = new Set(
      reportList.filter((r) => !r.revisada).map((r) => r.ocorrenciaId || r.id)
    );

    const publishedToday = mockInstagramPostsMemory.filter(
      (p) => p.dateKey === todayDateKey && (p.mode === 'city_daily' || p.mode === 'city_story')
    );
    const alreadyPublishedItemIds = new Set<string>();
    for (const p of publishedToday) {
      if (p.mode === 'city_daily') {
        for (const id of p.itemIds) alreadyPublishedItemIds.add(id);
      }
    }

    // Em modo mock local (`npm run dev`), caso os mocks fixos de BH tenham data anterior,
    // permite visualizar a amostra de BH como "hoje" para testes visuais no painel.
    const hasAnyMockItemToday =
      partnerList.some((oc) => {
        const ts = parseFlexibleDocTimestampMs(oc.timestamp);
        return ts > 0 && getBrazilDateKey(ts) === todayDateKey;
      }) ||
      resolvedList.some((r) => {
        const ts = parseFlexibleDocTimestampMs(r.data_revisao || r.data);
        return ts > 0 && getBrazilDateKey(ts) === todayDateKey;
      });

    const byCity = new Map<
      string,
      {
        cidade: string;
        estado: string;
        resolvidos: InstagramDraftCandidateItem[];
        transito: InstagramDraftCandidateItem[];
        mobilidade: InstagramDraftCandidateItem[];
        bairros: Set<string>;
      }
    >();

    const ensureBucket = (cidadeRaw: string, estadoRaw: string) => {
      const cidade = String(cidadeRaw || '').trim();
      const estado = normalizeState(String(estadoRaw || '').trim()).toUpperCase();
      if (!cidade || !estado) return null;
      const key = buildMulteiCitySocialDocId(cidade, estado);
      if (!byCity.has(key)) {
        byCity.set(key, {
          cidade,
          estado,
          resolvidos: [],
          transito: [],
          mobilidade: [],
          bairros: new Set()
        });
      }
      return { key, bucket: byCity.get(key)! };
    };

    for (const post of publishedToday) {
      if (post.cidade && post.estado) {
        ensureBucket(post.cidade, post.estado);
      }
    }

    const resolvedOcIdsToday = new Set<string>();
    for (const res of resolvedList) {
      if (res.resultado_revisao === 'improcedente' || res.status === 'improcedente') continue;
      const isApproved =
        res.resultado_revisao === 'procedente' ||
        res.status === 'procedente' ||
        res.status === 'resolvido';
      if (!isApproved) continue;
      const ts = parseFlexibleDocTimestampMs(res.data_revisao || res.data);
      if (!ts || (hasAnyMockItemToday && getBrazilDateKey(ts) !== todayDateKey)) continue;
      if (!res.ocorrenciaFotoUrl || !res.fotoUrl) continue;
      const entry = ensureBucket(res.cidade, res.estado);
      if (!entry) continue;
      const itemId = `res_${res.id}`;
      resolvedOcIdsToday.add(res.ocorrenciaId || res.id);
      if (res.bairro) entry.bucket.bairros.add(res.bairro);
      if (!alreadyPublishedItemIds.has(itemId)) {
        entry.bucket.resolvidos.push({
          id: itemId,
          ocorrenciaId: res.ocorrenciaId || res.id,
          category: 'resolvido',
          cidade: entry.bucket.cidade,
          estado: entry.bucket.estado,
          rua: res.rua || '',
          bairro: res.bairro || '',
          natureza: 'urbana',
          verificacao: '',
          photoUrl: res.ocorrenciaFotoUrl,
          resolvedPhotoUrl: res.fotoUrl,
          timestampMs: ts
        });
      }
    }

    for (const oc of partnerList) {
      const id = String(oc.id || '').trim();
      if (!id || oc.ativo === false || oc.possivel_duplicidade || oc.possivel_credencial) continue;
      if (pendingReportIds.has(id) || resolvedOcIdsToday.has(id)) continue;
      const ts = parseFlexibleDocTimestampMs(oc.timestamp);
      if (!ts || (hasAnyMockItemToday && getBrazilDateKey(ts) !== todayDateKey)) continue;
      const photo = String(oc.fotoUrl || oc.maskedImageUrl || '').trim();
      if (!photo) continue;
      const entry = ensureBucket(oc.cidade || '', oc.estado || '');
      if (!entry) continue;
      if (oc.bairro) entry.bucket.bairros.add(oc.bairro);
      if (alreadyPublishedItemIds.has(id)) continue;

      const isUrban = String(oc.natureza || '').toLowerCase() === 'urbana';
      const rawPhoto2 = String(
        oc.fotoUrl2 ||
          (Array.isArray(oc.fotosUrls) && oc.fotosUrls.length > 1 ? oc.fotosUrls[1] : '') ||
          ''
      ).trim();
      const secondaryPhotoUrl = rawPhoto2 && rawPhoto2 !== photo ? rawPhoto2 : undefined;
      const candidate: InstagramDraftCandidateItem = {
        id,
        ocorrenciaId: id,
        category: isUrban ? 'mobilidade' : 'transito',
        cidade: entry.bucket.cidade,
        estado: entry.bucket.estado,
        rua: oc.rua || '',
        bairro: oc.bairro || '',
        natureza: oc.natureza || 'infracao_veicular',
        verificacao: oc.verificacao || '',
        photoUrl: photo,
        secondaryPhotoUrl,
        timestampMs: ts
      };
      if (isUrban) entry.bucket.mobilidade.push(candidate);
      else entry.bucket.transito.push(candidate);
    }

    const drafts: InstagramDailyCityDraft[] = [];
    for (const [cityKey, b] of byCity.entries()) {
      const poolRes = secureShuffleCopy(b.resolvidos);
      const poolTra = secureShuffleCopy(b.transito);
      const poolMob = secureShuffleCopy(b.mobilidade);
      const selected = [
        ...poolRes.slice(0, 3),
        ...poolTra.slice(0, 3),
        ...poolMob.slice(0, 3)
      ];
      const cityPublished = publishedToday.filter(
        (p) => buildMulteiCitySocialDocId(p.cidade || '', p.estado || '') === cityKey
      );
      if (selected.length === 0 && cityPublished.length === 0) continue;

      drafts.push({
        cityKey,
        cidade: b.cidade,
        estado: b.estado,
        dateKey: todayDateKey,
        selectedItems: selected,
        poolResolvidos: poolRes,
        poolTransito: poolTra,
        poolMobilidade: poolMob,
        totalDia: poolRes.length + poolTra.length + poolMob.length,
        resolvidosDia: poolRes.length,
        transitoDia: poolTra.length,
        mobilidadeDia: poolMob.length,
        bairrosDia: Array.from(b.bairros),
        citySocial: mockCitySocialsMemory.get(cityKey) || null,
        publishedTodayPosts: cityPublished
      });
    }

    drafts.sort((a, b) => b.resolvidosDia - a.resolvidosDia || b.totalDia - a.totalDia);
    return { todayDateKey, drafts };
  }

  const { db } = getFirebaseServices();
  const [ocorrenciasSnap, resolvidosSnap, reportadasSnap, socialsSnap, postsSnap] =
    await Promise.all([
      getDocs(collection(db, OCORRENCIAS_COLLECTION)),
      getDocs(collection(db, RESOLVIDOS_COLLECTION)),
      getDocs(collection(db, REPORTADAS_COLLECTION)).catch(() => null),
      getDocs(collection(db, MULTEI_CITY_SOCIALS_COLLECTION)).catch(() => null),
      getDocs(
        query(collection(db, MULTEI_INSTAGRAM_POSTS_COLLECTION), where('dateKey', '==', todayDateKey))
      ).catch(() => null)
    ]);

  const pendingReportedOcorrenciaIds = new Set<string>();
  if (reportadasSnap) {
    reportadasSnap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const revisada = Boolean(
        d.revisada === true ||
          d.resultado_revisao === 'procedente' ||
          d.resultado_revisao === 'improcedente' ||
          d.resultado_revisao === 'nao_duplicidade'
      );
      if (!revisada) {
        const ocId = String(d.ocorrenciaId || docSnap.id || '').trim();
        if (ocId) pendingReportedOcorrenciaIds.add(ocId);
      }
    });
  }

  const socialsMap = new Map<string, MulteiCitySocialProfile>();
  if (socialsSnap) {
    socialsSnap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const id = docSnap.id;
      socialsMap.set(id, {
        id,
        cidade: String(d.cidade || '').trim(),
        estado: String(d.estado || '').trim().toUpperCase(),
        instagramPrefeitura: String(d.instagramPrefeitura || '').trim().replace(/^@+/, ''),
        instagramTransito: d.instagramTransito
          ? String(d.instagramTransito).trim().replace(/^@+/, '')
          : undefined,
        prefeituraName: d.prefeituraName ? String(d.prefeituraName) : undefined,
        prefeituraFollowers:
          typeof d.prefeituraFollowers === 'number' ? d.prefeituraFollowers : undefined,
        prefeituraPicUrl: d.prefeituraPicUrl ? String(d.prefeituraPicUrl) : undefined,
        transitoName: d.transitoName ? String(d.transitoName) : undefined,
        verificadoPorAdmin: Boolean(d.verificadoPorAdmin !== false),
        updatedAt: String(d.updatedAt || ''),
        updatedBy: d.updatedBy ? String(d.updatedBy) : undefined
      });
    });
  }

  const publishedTodayPosts: InstagramPublishedPostRecord[] = [];
  const alreadyPublishedIds = new Set<string>();
  if (postsSnap) {
    postsSnap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const postMode = d.mode === 'city_story' ? 'city_story' : 'city_daily';
      if (d.mode && d.mode !== 'city_daily' && d.mode !== 'city_story') return;
      const itemIds = Array.isArray(d.itemIds) ? d.itemIds.map(String) : [];
      if (postMode === 'city_daily') {
        for (const id of itemIds) alreadyPublishedIds.add(id);
      }
      publishedTodayPosts.push({
        id: docSnap.id,
        dateKey: String(d.dateKey || todayDateKey),
        mode: postMode,
        cidade: String(d.cidade || ''),
        estado: String(d.estado || ''),
        itemIds,
        instagramMediaId: String(d.instagramMediaId || ''),
        permalink: String(d.permalink || 'https://www.instagram.com/pcdvale/'),
        caption: String(d.caption || ''),
        publishedAt: String(d.publishedAt || ''),
        publishedBy: String(d.publishedBy || '')
      });
    });
  }

  const ocorrenciasById = new Map<string, Record<string, any>>();
  ocorrenciasSnap.forEach((docSnap) => {
    ocorrenciasById.set(docSnap.id, docSnap.data() || {});
  });

  const cityBuckets = new Map<
    string,
    {
      cidade: string;
      estado: string;
      resolvidos: InstagramDraftCandidateItem[];
      transito: InstagramDraftCandidateItem[];
      mobilidade: InstagramDraftCandidateItem[];
      bairros: Set<string>;
    }
  >();

  const getOrCreateBucket = (cidadeRaw: string, estadoRaw: string) => {
    const cidade = String(cidadeRaw || '').trim();
    const estado = normalizeState(String(estadoRaw || '').trim()).toUpperCase();
    if (!cidade || !/^[A-Z]{2}$/.test(estado)) return null;
    const key = buildMulteiCitySocialDocId(cidade, estado);
    if (!cityBuckets.has(key)) {
      cityBuckets.set(key, {
        cidade,
        estado,
        resolvidos: [],
        transito: [],
        mobilidade: [],
        bairros: new Set()
      });
    }
    return { key, bucket: cityBuckets.get(key)! };
  };

  // Garante que cidades já publicadas hoje continuem aparecendo na aba até 23:59
  for (const post of publishedTodayPosts) {
    if (post.cidade && post.estado) {
      getOrCreateBucket(post.cidade, post.estado);
    }
  }

  const resolvedOcorrenciaIdsToday = new Set<string>();

  // 1. Prioridade #1: Problemas Resolvidos aprovados hoje (00:00 até agora)
  resolvidosSnap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const statusRaw = String(d.status || '').trim().toLowerCase();
    const resultadoRaw = String(d.resultado_revisao || '').trim().toLowerCase();
    if (statusRaw === 'improcedente' || resultadoRaw === 'improcedente') return;

    const isApproved =
      resultadoRaw === 'procedente' || statusRaw === 'procedente' || statusRaw === 'resolvido';
    if (!isApproved) return;

    const ts = parseFlexibleDocTimestampMs(d.data_revisao || d.data);
    if (!ts || getBrazilDateKey(ts) !== todayDateKey) return;

    const ocorrenciaId = String(d.ocorrenciaId || docSnap.id || '').trim();
    const parentOc = ocorrenciasById.get(ocorrenciaId) || {};

    const beforeUrl = String(
      d.ocorrenciaFotoUrl || parentOc.fotoUrl || parentOc.foto || parentOc.image || ''
    ).trim();
    const afterUrl = String(d.fotoUrl || d.foto_resolucao || d.foto || '').trim();
    if (!beforeUrl || !afterUrl) return;

    const cidade = String(d.cidade || parentOc.cidade || '').trim();
    const estado = String(d.estado || parentOc.estado || '').trim();
    const rua = String(d.rua || parentOc.rua || '').trim();
    const bairro = String(d.bairro || parentOc.bairro || '').trim();

    const entry = getOrCreateBucket(cidade, estado);
    if (!entry) return;

    resolvedOcorrenciaIdsToday.add(ocorrenciaId);
    if (bairro) entry.bucket.bairros.add(bairro);

    const candidateId = `res_${docSnap.id}`;
    if (!alreadyPublishedIds.has(candidateId) && !alreadyPublishedIds.has(ocorrenciaId)) {
      entry.bucket.resolvidos.push({
        id: candidateId,
        ocorrenciaId,
        category: 'resolvido',
        cidade: entry.bucket.cidade,
        estado: entry.bucket.estado,
        rua,
        bairro,
        natureza: 'urbana',
        verificacao: '',
        photoUrl: beforeUrl,
        resolvedPhotoUrl: afterUrl,
        timestampMs: ts
      });
    }
  });

  // 2. Prioridade #2 (Trânsito) e #3 (Mobilidade Urbana) ativas registradas hoje (00:00 até agora)
  ocorrenciasSnap.forEach((docSnap) => {
    const id = docSnap.id;
    const d = docSnap.data() || {};

    const isAtivo =
      d.ativo !== undefined && d.ativo !== ''
        ? d.ativo === true || String(d.ativo).toLowerCase() === 'true'
        : true;
    if (!isAtivo) return;

    const isDuplicidade = Boolean(
      d.possivel_duplicidade === true || String(d.possivel_duplicidade).toLowerCase() === 'true'
    );
    const isPossivelCredencial = Boolean(
      d.possivel_credencial === true || String(d.possivel_credencial).toLowerCase() === 'true'
    );
    if (isDuplicidade || isPossivelCredencial) return;
    if (pendingReportedOcorrenciaIds.has(id) || resolvedOcorrenciaIdsToday.has(id)) return;

    const statusRes = String(d.status_resolucao || '').toLowerCase();
    if (d.resolvido === true || statusRes === 'resolvido') return;

    const ts = parseFlexibleDocTimestampMs(d.data || d.timestamp || d.createdAt);
    if (!ts || getBrazilDateKey(ts) !== todayDateKey) return;

    const photoUrl = String(d.fotoUrl || d.foto || d.image || '').trim();
    if (!photoUrl) return;
    const rawPhoto2 = String(
      d.fotoUrl2 ||
        d.foto2 ||
        (Array.isArray(d.fotosUrls) && d.fotosUrls.length > 1 ? d.fotosUrls[1] : '') ||
        ''
    ).trim();
    const secondaryPhotoUrl = rawPhoto2 && rawPhoto2 !== photoUrl ? rawPhoto2 : undefined;

    const cidade = String(d.cidade || '').trim();
    const estado = String(d.estado || '').trim();
    const rua = String(d.rua || '').trim();
    const bairro = String(d.bairro || '').trim();

    const entry = getOrCreateBucket(cidade, estado);
    if (!entry) return;
    if (bairro) entry.bucket.bairros.add(bairro);
    if (alreadyPublishedIds.has(id)) return;

    const natureza = String(d.natureza || 'infracao_veicular').trim();
    const isUrban = natureza.toLowerCase() === 'urbana';
    const candidate: InstagramDraftCandidateItem = {
      id,
      ocorrenciaId: id,
      category: isUrban ? 'mobilidade' : 'transito',
      cidade: entry.bucket.cidade,
      estado: entry.bucket.estado,
      rua,
      bairro,
      natureza,
      verificacao: String(d.verificacao || '').trim(),
      photoUrl,
      secondaryPhotoUrl,
      timestampMs: ts
    };

    if (isUrban) {
      entry.bucket.mobilidade.push(candidate);
    } else {
      entry.bucket.transito.push(candidate);
    }
  });

  const drafts: InstagramDailyCityDraft[] = [];
  for (const [cityKey, b] of cityBuckets.entries()) {
    const poolRes = secureShuffleCopy(b.resolvidos);
    const poolTra = secureShuffleCopy(b.transito);
    const poolMob = secureShuffleCopy(b.mobilidade);

    const selectedItems = [
      ...poolRes.slice(0, 3),
      ...poolTra.slice(0, 3),
      ...poolMob.slice(0, 3)
    ];

    const cityPosts = publishedTodayPosts.filter(
      (p) => buildMulteiCitySocialDocId(p.cidade || '', p.estado || '') === cityKey
    );

    if (selectedItems.length === 0 && cityPosts.length === 0) continue;

    drafts.push({
      cityKey,
      cidade: b.cidade,
      estado: b.estado,
      dateKey: todayDateKey,
      selectedItems,
      poolResolvidos: poolRes,
      poolTransito: poolTra,
      poolMobilidade: poolMob,
      totalDia: poolRes.length + poolTra.length + poolMob.length,
      resolvidosDia: poolRes.length,
      transitoDia: poolTra.length,
      mobilidadeDia: poolMob.length,
      bairrosDia: Array.from(b.bairros),
      citySocial: socialsMap.get(cityKey) || null,
      publishedTodayPosts: cityPosts
    });
  }

  drafts.sort(
    (a, b) =>
      b.selectedItems.length - a.selectedItems.length ||
      b.resolvidosDia - a.resolvidosDia ||
      b.totalDia - a.totalDia ||
      a.cidade.localeCompare(b.cidade, 'pt-BR')
  );

  return { todayDateKey, drafts };
}

/**
 * Calcula os indicadores consolidados do Multei para qualquer intervalo `[startDateKey, endDateKey]` (`YYYY-MM-DD`)
 * selecionado pelo Administrador na Fase 2 (Relatório Geral).
 */
export async function fetchInstagramGeneralReportForPeriod(
  startDateKey?: string,
  endDateKey?: string
): Promise<InstagramPeriodReportData> {
  const minKey = startDateKey && /^\d{4}-\d{2}-\d{2}$/.test(startDateKey) ? startDateKey : '';
  const maxKey = endDateKey && /^\d{4}-\d{2}-\d{2}$/.test(endDateKey) ? endDateKey : '';

  const isWithinPeriod = (tsMs: number): boolean => {
    if (!minKey && !maxKey) return true;
    if (!tsMs) return false;
    const key = getBrazilDateKey(tsMs);
    if (minKey && key < minKey) return false;
    if (maxKey && key > maxKey) return false;
    return true;
  };

  if (isFirebaseMockEnabled()) {
    const [partnerList, resolvedList] = await Promise.all([
      mockFetchPartnerIncidentsFromFirebase({}),
      mockFetchResolvedIncidentsForPanel()
    ]);

    let infracoesTransito = 0;
    let mobilidadeUrbana = 0;
    const cityCounts = new Map<string, number>();
    const resolvedIds = new Set<string>();

    for (const oc of partnerList) {
      if (oc.ativo === false || oc.possivel_duplicidade) continue;
      const ts = parseFlexibleDocTimestampMs(oc.timestamp);
      if (!isWithinPeriod(ts)) continue;

      if (String(oc.natureza || '').toLowerCase() === 'urbana') mobilidadeUrbana++;
      else infracoesTransito++;

      const c = String(oc.cidade || '').trim();
      const uf = normalizeState(String(oc.estado || '').trim()).toUpperCase();
      if (c) {
        const label = uf ? `${c} - ${uf}` : c;
        cityCounts.set(label, (cityCounts.get(label) || 0) + 1);
      }
    }

    for (const r of resolvedList) {
      if (r.resultado_revisao === 'improcedente' || r.status === 'improcedente') continue;
      const isApproved =
        r.resultado_revisao === 'procedente' ||
        r.status === 'procedente' ||
        r.status === 'resolvido';
      if (!isApproved) continue;
      const ts = parseFlexibleDocTimestampMs(r.data_revisao || r.data);
      if (!isWithinPeriod(ts)) continue;
      resolvedIds.add(r.ocorrenciaId || r.id);
    }

    const topCities = Array.from(cityCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => name);

    return {
      totalGeral: infracoesTransito + mobilidadeUrbana,
      cidadesCount: cityCounts.size,
      infracoesTransito,
      mobilidadeUrbana,
      resolvidos: resolvedIds.size,
      topCities
    };
  }

  const { db } = getFirebaseServices();
  const [ocorrenciasSnap, resolvidosSnap] = await Promise.all([
    getDocs(collection(db, OCORRENCIAS_COLLECTION)),
    getDocs(collection(db, RESOLVIDOS_COLLECTION))
  ]);

  let infracoesTransito = 0;
  let mobilidadeUrbana = 0;
  const cityCounts = new Map<string, number>();
  const resolvedIds = new Set<string>();

  ocorrenciasSnap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const isAtivo =
      d.ativo !== undefined && d.ativo !== ''
        ? d.ativo === true || String(d.ativo).toLowerCase() === 'true'
        : true;
    if (!isAtivo) return;

    const isDuplicidade = Boolean(
      d.possivel_duplicidade === true || String(d.possivel_duplicidade).toLowerCase() === 'true'
    );
    if (isDuplicidade) return;

    const ts = parseFlexibleDocTimestampMs(d.data || d.timestamp || d.createdAt);
    if (!isWithinPeriod(ts)) return;

    if (String(d.natureza || '').toLowerCase() === 'urbana') {
      mobilidadeUrbana++;
    } else {
      infracoesTransito++;
    }

    const c = String(d.cidade || '').trim();
    const uf = normalizeState(String(d.estado || '').trim()).toUpperCase();
    if (c) {
      const label = uf ? `${c} - ${uf}` : c;
      cityCounts.set(label, (cityCounts.get(label) || 0) + 1);
    }

    const statusRes = String(d.status_resolucao || '').toLowerCase();
    const isResolvidoOc = Boolean(
      (d.resolvido === true ||
        String(d.resolvido).toLowerCase() === 'true' ||
        statusRes === 'resolvido') &&
        statusRes !== 'improcedente'
    );
    if (isResolvidoOc) {
      const resTs = parseFlexibleDocTimestampMs(d.data_resolucao || d.data || d.timestamp);
      if (isWithinPeriod(resTs || ts)) {
        resolvedIds.add(docSnap.id);
      }
    }
  });

  resolvidosSnap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const statusRaw = String(d.status || '').toLowerCase();
    const resultadoRaw = String(d.resultado_revisao || '').toLowerCase();
    if (statusRaw === 'improcedente' || resultadoRaw === 'improcedente') return;

    const isApproved =
      resultadoRaw === 'procedente' || statusRaw === 'procedente' || statusRaw === 'resolvido';
    if (!isApproved) return;

    const ts = parseFlexibleDocTimestampMs(d.data_revisao || d.data);
    if (!isWithinPeriod(ts)) return;

    const key = String(d.ocorrenciaId || docSnap.id || '').trim();
    if (key) resolvedIds.add(key);
  });

  const topCities = Array.from(cityCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name]) => name);

  return {
    totalGeral: infracoesTransito + mobilidadeUrbana,
    cidadesCount: cityCounts.size,
    infracoesTransito,
    mobilidadeUrbana,
    resolvidos: resolvedIds.size,
    topCities
  };
}

// =============================================================================
// PARCERIA DE ESTABELECIMENTOS (FIRESTORE + DELEGAÇÃO PARA MOCK LOCAL)
// =============================================================================

let activeEstablishmentsCache: { items: PartnerEstablishment[]; fetchedAt: number } | null = null;
const ACTIVE_ESTABLISHMENTS_CACHE_TTL_MS = 5 * 60 * 1000;

function mapDocToEstablishment(docId: string, d: Record<string, any>): PartnerEstablishment | null {
  if (!d) return null;
  const lat = Number(d.latitude);
  const lng = Number(d.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const cidade = String(d.cidade || '').trim();
  const rawEstado = String(d.estado || '').trim();
  const estado = (normalizeState(rawEstado) || rawEstado).toUpperCase();
  return {
    id: docId,
    nome: String(d.nome || '').trim(),
    categoria: normalizeEstablishmentCategory(d.categoria),
    endereco: String(d.endereco || '').trim(),
    bairro: String(d.bairro || '').trim(),
    cidade,
    estado,
    ...buildCityStateKeys(cidade, estado),
    latitude: lat,
    longitude: lng,
    raio_metros: clampEstablishmentRadius(d.raio_metros),
    pisos: sanitizeEstablishmentFloors(d.pisos),
    ativo: !(d.ativo === false || String(d.ativo).trim().toLowerCase() === 'false'),
    createdAt: d.createdAt ? String(d.createdAt) : undefined,
    updatedAt: d.updatedAt ? String(d.updatedAt) : undefined
  };
}

async function fetchActiveEstablishmentsCached(db: Firestore): Promise<PartnerEstablishment[]> {
  const now = Date.now();
  if (
    activeEstablishmentsCache &&
    now - activeEstablishmentsCache.fetchedAt < ACTIVE_ESTABLISHMENTS_CACHE_TTL_MS
  ) {
    return activeEstablishmentsCache.items;
  }
  const snap = await getDocs(
    query(collection(db, ESTABELECIMENTOS_COLLECTION), where('ativo', '==', true))
  );
  const items: PartnerEstablishment[] = [];
  snap.forEach((docSnap) => {
    const mapped = mapDocToEstablishment(docSnap.id, docSnap.data() || {});
    if (mapped && mapped.ativo) items.push(mapped);
  });
  activeEstablishmentsCache = { items, fetchedAt: now };
  return items;
}

export async function fetchEstablishmentsFromFirebase(): Promise<PartnerEstablishment[]> {
  if (isFirebaseMockEnabled()) {
    return mockFetchEstablishmentsFromFirebase();
  }
  const { db } = getFirebaseServices();
  const snap = await getDocs(collection(db, ESTABELECIMENTOS_COLLECTION));
  const items: PartnerEstablishment[] = [];
  snap.forEach((docSnap) => {
    const mapped = mapDocToEstablishment(docSnap.id, docSnap.data() || {});
    if (mapped) items.push(mapped);
  });
  items.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return items;
}

/**
 * Consulta leve (com cache em memória de 5 min) usada no fluxo de registro de ocorrência
 * para confirmar se a pessoa está em um estabelecimento parceiro e exibir seus pisos.
 */
export async function fetchActiveEstablishmentsForMatching(): Promise<PartnerEstablishment[]> {
  if (isFirebaseMockEnabled()) {
    return mockFetchActiveEstablishmentsForMatching();
  }
  try {
    const { db } = getFirebaseServices();
    return await fetchActiveEstablishmentsCached(db);
  } catch {
    return [];
  }
}

export async function updateEstablishmentFloorsInFirebase(
  id: string,
  pisos: string[]
): Promise<PartnerEstablishment> {
  if (isFirebaseMockEnabled()) {
    return mockUpdateEstablishmentFloorsInFirebase(id, pisos);
  }
  const cleanId = String(id || '').trim();
  if (!cleanId || cleanId.includes('/')) throw new Error('ID do estabelecimento inválido.');
  const cleanFloors = sanitizeEstablishmentFloors(pisos);
  const { db } = getFirebaseServices();
  const refEst = doc(db, ESTABELECIMENTOS_COLLECTION, cleanId);
  const nowIso = new Date().toISOString();
  await setDoc(refEst, { pisos: cleanFloors, updatedAt: nowIso }, { merge: true });
  activeEstablishmentsCache = null;
  const snap = await getDoc(refEst);
  const mapped = snap.exists() ? mapDocToEstablishment(snap.id, snap.data() || {}) : null;
  if (!mapped) throw new Error('Estabelecimento não encontrado após atualizar pisos.');
  return mapped;
}

export async function fetchEstablishmentByIdFromFirebase(
  id: string
): Promise<PartnerEstablishment | null> {
  if (isFirebaseMockEnabled()) {
    return mockFetchEstablishmentByIdFromFirebase(id);
  }
  const cleanId = String(id || '').trim();
  if (!cleanId || cleanId.includes('/')) return null;
  const { db } = getFirebaseServices();
  const snap = await getDoc(doc(db, ESTABELECIMENTOS_COLLECTION, cleanId));
  if (!snap.exists()) return null;
  return mapDocToEstablishment(snap.id, snap.data() || {});
}

export async function createEstablishmentInFirebase(
  payload: SaveEstablishmentPayload
): Promise<PartnerEstablishment> {
  if (isFirebaseMockEnabled()) {
    return mockCreateEstablishmentInFirebase(payload);
  }
  const valid = validateEstablishmentPayload(payload);
  const { db } = getFirebaseServices();
  const newRef = doc(collection(db, ESTABELECIMENTOS_COLLECTION));
  const nowIso = new Date().toISOString();
  const docData: PartnerEstablishment = {
    id: newRef.id,
    ...valid,
    ...buildCityStateKeys(valid.cidade, valid.estado),
    createdAt: nowIso,
    updatedAt: nowIso
  };
  await setDoc(newRef, docData);
  activeEstablishmentsCache = null;
  return docData;
}

export async function updateEstablishmentInFirebase(
  id: string,
  payload: SaveEstablishmentPayload
): Promise<PartnerEstablishment> {
  if (isFirebaseMockEnabled()) {
    return mockUpdateEstablishmentInFirebase(id, payload);
  }
  const cleanId = String(id || '').trim();
  if (!cleanId || cleanId.includes('/')) throw new Error('ID do estabelecimento inválido.');
  const valid = validateEstablishmentPayload(payload);
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const patch = {
    ...valid,
    ...buildCityStateKeys(valid.cidade, valid.estado),
    updatedAt: nowIso
  };
  await setDoc(doc(db, ESTABELECIMENTOS_COLLECTION, cleanId), patch, { merge: true });
  activeEstablishmentsCache = null;
  return { id: cleanId, ...patch };
}

export async function toggleEstablishmentActiveInFirebase(
  id: string,
  ativo: boolean
): Promise<void> {
  if (isFirebaseMockEnabled()) {
    return mockToggleEstablishmentActiveInFirebase(id, ativo);
  }
  const cleanId = String(id || '').trim();
  if (!cleanId || cleanId.includes('/')) throw new Error('ID do estabelecimento inválido.');
  const { db } = getFirebaseServices();
  await setDoc(
    doc(db, ESTABELECIMENTOS_COLLECTION, cleanId),
    { ativo: Boolean(ativo), updatedAt: new Date().toISOString() },
    { merge: true }
  );
  activeEstablishmentsCache = null;
}

export async function deleteEstablishmentInFirebase(id: string): Promise<void> {
  if (isFirebaseMockEnabled()) {
    return mockDeleteEstablishmentInFirebase(id);
  }
  const cleanId = String(id || '').trim();
  if (!cleanId || cleanId.includes('/')) throw new Error('ID do estabelecimento inválido.');
  const { db } = getFirebaseServices();
  await deleteDoc(doc(db, ESTABELECIMENTOS_COLLECTION, cleanId));
  activeEstablishmentsCache = null;
}

export async function fetchEstablishmentIncidentsFromFirebase(
  establishmentId: string
): Promise<ReportedIncident[]> {
  if (isFirebaseMockEnabled()) {
    return mockFetchEstablishmentIncidentsFromFirebase(establishmentId);
  }
  const cleanId = String(establishmentId || '').trim();
  if (!cleanId || cleanId.includes('/')) return [];
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, OCORRENCIAS_COLLECTION), where('estabelecimento_id', '==', cleanId))
  );
  const items: ReportedIncident[] = [];
  snap.forEach((docSnap) => {
    const mapped = mapDocToIncident(docSnap.id, docSnap.data() || {});
    if (mapped) items.push(mapped);
  });
  items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return items;
}

export async function recordEstablishmentActionInFirebase(params: {
  ocorrenciaId: string;
  establishmentId: string;
  nota: string;
  fotoBase64?: string;
}): Promise<ReportedIncident> {
  if (isFirebaseMockEnabled()) {
    return mockRecordEstablishmentActionInFirebase(params);
  }
  const cleanOcId = String(params.ocorrenciaId || '').trim();
  const cleanEstId = String(params.establishmentId || '').trim();
  if (!cleanOcId || cleanOcId.includes('/')) throw new Error('ID da ocorrência inválido.');
  if (!cleanEstId) throw new Error('Estabelecimento não identificado.');
  const cleanNota = validateEstablishmentActionNote(params.nota);

  const { db, storage } = getFirebaseServices();
  const refOc = doc(db, OCORRENCIAS_COLLECTION, cleanOcId);
  const snap = await getDoc(refOc);
  if (!snap.exists()) throw new Error('Ocorrência não encontrada.');
  const raw = snap.data() || {};
  if (String(raw.estabelecimento_id || '').trim() !== cleanEstId) {
    throw new Error('Esta ocorrência não está vinculada ao seu estabelecimento.');
  }
  if (!canEstablishmentActOnIncident(raw)) {
    throw new Error(
      'O prazo de atuação para esta ocorrência já encerrou (somente no mesmo dia até 23:59).'
    );
  }

  let uploadedFotoUrl = '';
  if (params.fotoBase64) {
    const { bytes, contentType } = base64ToUint8Array(params.fotoBase64);
    const fotoStorageRef = storageRef(storage, `estabelecimentos_atuacoes/${cleanOcId}.webp`);
    await uploadBytes(fotoStorageRef, bytes, {
      contentType: contentType || 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    });
    uploadedFotoUrl = await getDownloadURL(fotoStorageRef);
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, any> = {
    estabelecimento_status: 'atuou',
    estabelecimento_atuou_em: nowIso,
    estabelecimento_nota: cleanNota,
    ...(uploadedFotoUrl ? { estabelecimento_foto_url: uploadedFotoUrl } : {})
  };
  await setDoc(refOc, patch, { merge: true });

  void notifyMulteiLiveDelta('denunciasPainel', 1, {
    cidade: raw.cidade,
    estado: raw.estado,
    rua: raw.rua,
    natureza: raw.natureza,
    ocorrenciaId: cleanOcId,
    estabelecimentoId: cleanEstId,
    action: 'atuacao_estabelecimento'
  });

  const mapped = mapDocToIncident(cleanOcId, { ...raw, ...patch });
  if (!mapped) throw new Error('Falha ao atualizar ocorrência.');
  return mapped;
}

export async function markIncidentOutOfEstablishmentPerimeterInFirebase(params: {
  ocorrenciaId: string;
  establishmentId: string;
  motivo: EstablishmentOutOfScopeReason;
}): Promise<ReportedIncident> {
  if (isFirebaseMockEnabled()) {
    return mockMarkIncidentOutOfEstablishmentPerimeterInFirebase(params);
  }
  const cleanOcId = String(params.ocorrenciaId || '').trim();
  const cleanEstId = String(params.establishmentId || '').trim();
  if (!cleanOcId || cleanOcId.includes('/')) throw new Error('ID da ocorrência inválido.');
  if (!cleanEstId) throw new Error('Estabelecimento não identificado.');
  if (!isValidOutOfScopeReason(params.motivo)) {
    throw new Error('Selecione um motivo válido.');
  }

  const { db } = getFirebaseServices();
  const refOc = doc(db, OCORRENCIAS_COLLECTION, cleanOcId);
  const snap = await getDoc(refOc);
  if (!snap.exists()) throw new Error('Ocorrência não encontrada.');
  const raw = snap.data() || {};
  if (String(raw.estabelecimento_id || '').trim() !== cleanEstId) {
    throw new Error('Esta ocorrência não está vinculada ao seu estabelecimento.');
  }
  if (!canEstablishmentActOnIncident(raw)) {
    throw new Error('O prazo do dia para alterar esta ocorrência já encerrou.');
  }

  const nowIso = new Date().toISOString();
  const patch = {
    estabelecimento_status: 'fora_perimetro',
    estabelecimento_fora_motivo: params.motivo,
    estabelecimento_fora_em: nowIso
  };
  await setDoc(refOc, patch, { merge: true });

  const mapped = mapDocToIncident(cleanOcId, { ...raw, ...patch });
  if (!mapped) throw new Error('Falha ao atualizar ocorrência.');
  return mapped;
}




