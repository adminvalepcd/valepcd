/**
 * Regras de domínio da Parceria de Estabelecimentos do Multei.
 *
 * - Correspondência por perímetro (pin + raio ajustável 50 m..300 m) combinada com endereço.
 * - Prazo de atuação estritamente no mesmo dia da ocorrência (00:00–23:59, horário de Brasília).
 * - Passou do dia sem atuação → entra automaticamente no estado público "Sem atuação no dia"
 *   e na estatística de não resolvidas (histórico somente leitura para trânsito e mobilidade).
 * - Selo público genérico (nunca exibe nome comercial do estabelecimento no badge).
 */

export const ESTABLISHMENT_RADIUS_MIN_M = 50;
export const ESTABLISHMENT_RADIUS_MAX_M = 300;
export const ESTABLISHMENT_RADIUS_DEFAULT_M = 150;
export const ESTABLISHMENT_ADDRESS_MATCH_EXTRA_M = 75;

export const MIN_ESTABLISHMENT_NOTE_LEN = 20;
export const MAX_ESTABLISHMENT_NOTE_LEN = 400;
export const MAX_ESTABLISHMENT_FLOORS = 40;
export const MAX_ESTABLISHMENT_FLOOR_LABEL_LEN = 48;

export const ESTABLISHMENT_FLOOR_SUGGESTIONS: ReadonlyArray<string> = [
  'Subsolo 2',
  'Subsolo 1',
  'Estacionamento G1',
  'Estacionamento G2',
  'Estacionamento G3',
  'Térreo',
  'Piso L1',
  'Piso L2',
  'Piso L3',
  'Cobertura',
  'Entrada Principal'
];

export const BRAZIL_TIMEZONE = 'America/Sao_Paulo';

export type EstablishmentCategory =
  | 'shopping'
  | 'supermercado'
  | 'hospital'
  | 'universidade'
  | 'aeroporto'
  | 'estacionamento'
  | 'outro';

export const ESTABLISHMENT_CATEGORY_OPTIONS: ReadonlyArray<{
  value: EstablishmentCategory;
  label: string;
}> = [
  { value: 'shopping', label: 'Shopping center' },
  { value: 'supermercado', label: 'Supermercado / Hipermercado' },
  { value: 'hospital', label: 'Hospital / Clínica' },
  { value: 'universidade', label: 'Universidade / Instituição de ensino' },
  { value: 'aeroporto', label: 'Aeroporto / Rodoviária' },
  { value: 'estacionamento', label: 'Estacionamento privado' },
  { value: 'outro', label: 'Outro estabelecimento' }
];

const ALLOWED_CATEGORIES: ReadonlySet<string> = new Set(
  ESTABLISHMENT_CATEGORY_OPTIONS.map((c) => c.value)
);

export type EstablishmentRawStatus = '' | 'notificada' | 'atuou' | 'fora_perimetro';
export type EstablishmentPublicState = 'none' | 'notificada' | 'atuou' | 'sem_atuacao';

export type EstablishmentOutOfScopeReason = 'via_publica' | 'vizinho' | 'gps_impreciso';

export const ESTABLISHMENT_OUT_OF_SCOPE_REASONS: ReadonlyArray<{
  value: EstablishmentOutOfScopeReason;
  label: string;
  helper: string;
}> = [
  {
    value: 'via_publica',
    label: 'Via pública ou calçada externa',
    helper: 'Ocorrência fora do terreno privado (competência municipal).'
  },
  {
    value: 'vizinho',
    label: 'Estabelecimento ou imóvel vizinho',
    helper: 'O registro pertence a outro prédio ou estacionamento próximo.'
  },
  {
    value: 'gps_impreciso',
    label: 'Localização GPS imprecisa',
    helper: 'A foto não corresponde ao nosso estabelecimento nem acessos.'
  }
];

const ALLOWED_OUT_OF_SCOPE_REASONS: ReadonlySet<string> = new Set(
  ESTABLISHMENT_OUT_OF_SCOPE_REASONS.map((r) => r.value)
);

export const ESTABLISHMENT_ACTION_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  text: string;
}> = [
  {
    id: 'motorista_orientado',
    label: 'Motorista orientado e vaga liberada',
    text: 'Equipe de segurança acionada no estacionamento. O responsável pelo veículo foi localizado, orientado sobre o uso exclusivo da vaga PcD e a vaga foi liberada.'
  },
  {
    id: 'seguranca_local',
    label: 'Equipe de segurança acionada no local',
    text: 'Equipe operacional deslocada até o ponto informado para verificação imediata e orientação preventiva no local.'
  },
  {
    id: 'manutencao_acionada',
    label: 'Manutenção acionada e área sinalizada',
    text: 'Equipe de manutenção predial acionada para reparo do item de acessibilidade; o local foi sinalizado provisoriamente para segurança das pessoas.'
  }
];

export interface PartnerEstablishment {
  id: string;
  nome: string;
  categoria: EstablishmentCategory;
  endereco: string;
  bairro: string;
  cidade: string;
  estado: string;
  cidade_key?: string;
  estado_key?: string;
  latitude: number;
  longitude: number;
  raio_metros: number;
  pisos: string[];
  ativo: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SaveEstablishmentPayload {
  nome: string;
  categoria: EstablishmentCategory;
  endereco: string;
  bairro?: string;
  cidade: string;
  estado: string;
  latitude: number;
  longitude: number;
  raio_metros: number;
  pisos?: string[];
  ativo?: boolean;
}

export interface EstablishmentMatchResult {
  establishment: PartnerEstablishment;
  distanceMeters: number;
  matchedBy: 'raio' | 'endereco';
}

export interface EstablishmentPublicBadgeMeta {
  state: Exclude<EstablishmentPublicState, 'none'>;
  label: string;
  shortLabel: string;
  icon: 'bell' | 'shield-check' | 'clock';
  tone: 'notified' | 'acted' | 'expired';
}

export function normalizeEstablishmentCategory(raw: unknown): EstablishmentCategory {
  const clean = String(raw || '').trim().toLowerCase();
  return ALLOWED_CATEGORIES.has(clean) ? (clean as EstablishmentCategory) : 'outro';
}

export function getEstablishmentCategoryLabel(raw: unknown): string {
  const cat = normalizeEstablishmentCategory(raw);
  return ESTABLISHMENT_CATEGORY_OPTIONS.find((c) => c.value === cat)?.label || 'Estabelecimento';
}

export function getOutOfScopeReasonLabel(raw: unknown): string {
  const clean = String(raw || '').trim().toLowerCase();
  return (
    ESTABLISHMENT_OUT_OF_SCOPE_REASONS.find((r) => r.value === clean)?.label ||
    'Fora do perímetro do estabelecimento'
  );
}

export function isValidOutOfScopeReason(raw: unknown): raw is EstablishmentOutOfScopeReason {
  return typeof raw === 'string' && ALLOWED_OUT_OF_SCOPE_REASONS.has(raw);
}

export function clampEstablishmentRadius(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return ESTABLISHMENT_RADIUS_DEFAULT_M;
  return Math.max(ESTABLISHMENT_RADIUS_MIN_M, Math.min(ESTABLISHMENT_RADIUS_MAX_M, n));
}

export function sanitizeEstablishmentFloorLabel(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_ESTABLISHMENT_FLOOR_LABEL_LEN);
}

/** Sanitiza e remove duplicidades (case-insensitive) da lista de pisos/setores do estabelecimento. */
export function sanitizeEstablishmentFloors(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = sanitizeEstablishmentFloorLabel(item);
    if (!clean) continue;
    const key = clean
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= MAX_ESTABLISHMENT_FLOORS) break;
  }
  return out;
}

/** Valida o piso selecionado pelo cidadão contra a lista cadastrada do estabelecimento (allow-list). */
export function sanitizeSelectedEstablishmentFloor(
  raw: unknown,
  allowedFloors?: string[] | null
): string {
  const clean = sanitizeEstablishmentFloorLabel(raw);
  if (!clean) return '';
  if (!Array.isArray(allowedFloors) || allowedFloors.length === 0) {
    return '';
  }
  const cleanKey = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const exact = allowedFloors.find(
    (f) =>
      f
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') === cleanKey
  );
  return exact || '';
}

export function getHaversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeAddressToken(val: unknown): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(av\.?|avenida)\b/g, 'avenida')
    .replace(/\b(r\.?|rua)\b/g, 'rua')
    .replace(/\b(al\.?|alameda)\b/g, 'alameda')
    .replace(/\b(p[çc]a\.?|praca)\b/g, 'praca')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractStreetNumber(normalizedAddr: string): string {
  const match = normalizedAddr.match(/\b(\d{1,6})\b/);
  return match ? match[1] : '';
}

function stripStreetNumber(normalizedAddr: string): string {
  return normalizedAddr.replace(/\b\d{1,6}\b/g, '').replace(/\s+/g, ' ').trim();
}

function addressesMatch(
  incRua: unknown,
  incCidade: unknown,
  incEstado: unknown,
  est: PartnerEstablishment
): boolean {
  const estStreet = normalizeAddressToken(est.endereco);
  const incStreet = normalizeAddressToken(incRua);
  if (!estStreet || !incStreet) return false;

  const estCity = normalizeAddressToken(est.cidade);
  const incCity = normalizeAddressToken(incCidade);
  if (estCity && incCity && estCity !== incCity) return false;

  const estUf = String(est.estado || '').trim().toUpperCase();
  const incUf = String(incEstado || '').trim().toUpperCase();
  if (estUf && incUf && estUf !== incUf) return false;

  if (estStreet === incStreet) return true;

  const estNum = extractStreetNumber(estStreet);
  const incNum = extractStreetNumber(incStreet);
  const estName = stripStreetNumber(estStreet);
  const incName = stripStreetNumber(incStreet);

  if (!estName || !incName) return false;
  const streetSimilar = estName === incName || estName.includes(incName) || incName.includes(estName);
  if (!streetSimilar) return false;

  // Se ambos possuem número, exigimos igualdade do número para não capturar outra quadra da mesma avenida
  if (estNum && incNum) {
    return estNum === incNum;
  }
  return false;
}

/**
 * Encontra o estabelecimento parceiro ativo correspondente a uma nova ocorrência
 * combinando pin + raio ajustável (50–300 m) com validação de endereço (margem extra de 75 m
 * para compensar deriva de GPS dentro de estacionamentos cobertos).
 */
export function matchEstablishmentForIncident(
  incident: {
    latitude: number;
    longitude: number;
    rua?: string;
    cidade?: string;
    estado?: string;
  },
  establishments: PartnerEstablishment[]
): EstablishmentMatchResult | null {
  const lat = Number(incident.latitude);
  const lng = Number(incident.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (!Array.isArray(establishments) || establishments.length === 0) return null;

  let best: EstablishmentMatchResult | null = null;

  for (const est of establishments) {
    if (!est || !est.ativo) continue;
    const estLat = Number(est.latitude);
    const estLng = Number(est.longitude);
    if (!Number.isFinite(estLat) || !Number.isFinite(estLng)) continue;

    const radius = clampEstablishmentRadius(est.raio_metros);
    const distanceMeters = getHaversineMeters(lat, lng, estLat, estLng);

    let matchedBy: 'raio' | 'endereco' | null = null;
    if (distanceMeters <= radius) {
      matchedBy = 'raio';
    } else if (
      distanceMeters <= radius + ESTABLISHMENT_ADDRESS_MATCH_EXTRA_M &&
      addressesMatch(incident.rua, incident.cidade, incident.estado, est)
    ) {
      matchedBy = 'endereco';
    }

    if (!matchedBy) continue;
    if (!best || distanceMeters < best.distanceMeters) {
      best = {
        establishment: est,
        distanceMeters: Math.round(distanceMeters),
        matchedBy
      };
    }
  }

  return best;
}

const brazilDayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BRAZIL_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

const brazilPartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: BRAZIL_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

/** Retorna YYYY-MM-DD no fuso oficial de Brasília (America/Sao_Paulo). */
export function getBrazilDayKey(dateLike: string | number | Date | null | undefined): string {
  if (!dateLike) return '';
  const d = dateLike instanceof Date ? dateLike : new Date(dateLike);
  if (Number.isNaN(d.getTime())) return '';
  return brazilDayFormatter.format(d);
}

/** Verifica se a ocorrência ainda está dentro do próprio dia civil (00:00–23:59 BRT). */
export function isSameBrazilDay(
  incidentDateLike: string | number | Date | null | undefined,
  now: Date = new Date()
): boolean {
  const incDay = getBrazilDayKey(incidentDateLike);
  const nowDay = getBrazilDayKey(now);
  if (!incDay || !nowDay) return false;
  return incDay === nowDay;
}

/**
 * Resolve o estado público exibido no mapa/lista e usado nas estatísticas do estabelecimento.
 * Passou de 23:59 do dia da ocorrência sem atuação → vira automaticamente `'sem_atuacao'`.
 */
export function resolveEstablishmentPublicState(
  incident: Record<string, any> | null | undefined,
  now: Date = new Date()
): EstablishmentPublicState {
  if (!incident) return 'none';
  const estId = String(incident.estabelecimento_id || '').trim();
  const rawStatus = String(incident.estabelecimento_status || '').trim().toLowerCase();

  if (!estId && !rawStatus) return 'none';
  if (rawStatus === 'fora_perimetro') return 'none';
  if (rawStatus === 'atuou') return 'atuou';
  if (rawStatus === 'sem_atuacao') return 'sem_atuacao';

  if (rawStatus === 'notificada' || estId) {
    const refDate = incident.data || incident.timestamp || incident.estabelecimento_notificada_em;
    return isSameBrazilDay(refDate, now) ? 'notificada' : 'sem_atuacao';
  }

  return 'none';
}

/**
 * Regra de negócio (A2): o estabelecimento só pode atuar (ou marcar fora do perímetro)
 * dentro do próprio dia da ocorrência (00:00–23:59 BRT). Após a virada do dia, bloqueia
 * todos os tipos (trânsito e mobilidade) como histórico somente leitura.
 */
export function canEstablishmentActOnIncident(
  incident: Record<string, any> | null | undefined,
  now: Date = new Date()
): boolean {
  return resolveEstablishmentPublicState(incident, now) === 'notificada';
}

/** Metadados visuais do selo público genérico (sem expor nome comercial). */
export function getEstablishmentBadgeMeta(
  state: EstablishmentPublicState
): EstablishmentPublicBadgeMeta | null {
  if (state === 'notificada') {
    return {
      state: 'notificada',
      label: 'Administração notificada',
      shortLabel: 'Admin. notificada',
      icon: 'bell',
      tone: 'notified'
    };
  }
  if (state === 'atuou') {
    return {
      state: 'atuou',
      label: 'Administração atuou',
      shortLabel: 'Admin. atuou',
      icon: 'shield-check',
      tone: 'acted'
    };
  }
  if (state === 'sem_atuacao') {
    return {
      state: 'sem_atuacao',
      label: 'Sem atuação no dia',
      shortLabel: 'Sem atuação no dia',
      icon: 'clock',
      tone: 'expired'
    };
  }
  return null;
}

/** Calcula quanto tempo falta até 23:59 BRT do dia da ocorrência. */
export function getSameDayDeadlineInfo(
  incidentDateLike: string | number | Date | null | undefined,
  now: Date = new Date()
): { label: string; isUrgent: boolean; expired: boolean } {
  if (!isSameBrazilDay(incidentDateLike, now)) {
    return {
      label: 'Prazo do dia encerrado às 23:59',
      isUrgent: false,
      expired: true
    };
  }

  const parts = brazilPartsFormatter.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const totalMinutesNow = hour * 60 + minute;
  const remainingMinutes = Math.max(0, 23 * 60 + 59 - totalMinutesNow);
  const remHours = Math.floor(remainingMinutes / 60);
  const remMins = remainingMinutes % 60;

  let remText = '';
  if (remHours > 0 && remMins > 0) {
    remText = `restam ${remHours}h ${remMins}min`;
  } else if (remHours > 0) {
    remText = `restam ${remHours}h`;
  } else {
    remText = `restam ${Math.max(1, remMins)} min`;
  }

  return {
    label: `Prazo hoje até 23:59 · ${remText}`,
    isUrgent: remainingMinutes <= 180,
    expired: false
  };
}

/** Formata o tempo decorrido desde o registro ("há 12 min", "há 2h 15min", "ontem"). */
export function formatElapsedSince(
  dateLike: string | number | Date | null | undefined,
  now: Date = new Date()
): string {
  if (!dateLike) return '';
  const d = dateLike instanceof Date ? dateLike : new Date(dateLike);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Math.max(0, now.getTime() - d.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'agora mesmo';
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24 && isSameBrazilDay(d, now)) {
    return remMins > 0 ? `há ${hours}h ${remMins}min` : `há ${hours}h`;
  }
  const days = Math.max(1, Math.floor(diffMs / 86400000));
  return days === 1 ? 'ontem' : `há ${days} dias`;
}

/** Calcula duração de resposta entre a ocorrência e a atuação em texto curto. */
export function formatResponseDuration(
  createdIso: string | null | undefined,
  actedIso: string | null | undefined
): string {
  if (!createdIso || !actedIso) return '';
  const start = new Date(createdIso).getTime();
  const end = new Date(actedIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return '';
  const mins = Math.max(1, Math.round((end - start) / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

export function validateEstablishmentPayload(payload: SaveEstablishmentPayload): {
  nome: string;
  categoria: EstablishmentCategory;
  endereco: string;
  bairro: string;
  cidade: string;
  estado: string;
  latitude: number;
  longitude: number;
  raio_metros: number;
  pisos: string[];
  ativo: boolean;
} {
  const nome = String(payload.nome || '').trim();
  const endereco = String(payload.endereco || '').trim();
  const bairro = String(payload.bairro || '').trim();
  const cidade = String(payload.cidade || '').trim();
  const estado = String(payload.estado || '').trim().toUpperCase();
  const latitude = Number(payload.latitude);
  const longitude = Number(payload.longitude);
  const raio_metros = clampEstablishmentRadius(payload.raio_metros);
  const pisos = sanitizeEstablishmentFloors(payload.pisos);
  const categoria = normalizeEstablishmentCategory(payload.categoria);
  const ativo = payload.ativo !== false;

  if (nome.length < 2 || nome.length > 100) {
    throw new Error('Informe o nome do estabelecimento (entre 2 e 100 caracteres).');
  }
  if (endereco.length < 4 || endereco.length > 160) {
    throw new Error('Informe o endereço principal do estabelecimento (rua e número).');
  }
  if (!cidade || cidade.length > 80) {
    throw new Error('Informe a cidade do estabelecimento.');
  }
  if (!/^[A-Z]{2}$/.test(estado)) {
    throw new Error('Informe a UF com 2 letras (ex.: MG, SP).');
  }
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) {
    throw new Error('Latitude inválida. Busque o endereço ou clique no mapa para definir o ponto.');
  }
  if (!Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    throw new Error('Longitude inválida. Busque o endereço ou clique no mapa para definir o ponto.');
  }

  return {
    nome,
    categoria,
    endereco,
    bairro: bairro.slice(0, 80),
    cidade,
    estado,
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    raio_metros,
    pisos,
    ativo
  };
}

export function validateEstablishmentActionNote(raw: unknown): string {
  const clean = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  if (clean.length < MIN_ESTABLISHMENT_NOTE_LEN) {
    throw new Error(
      `A nota de atuação é obrigatória e deve ter pelo menos ${MIN_ESTABLISHMENT_NOTE_LEN} caracteres.`
    );
  }
  if (clean.length > MAX_ESTABLISHMENT_NOTE_LEN) {
    throw new Error(
      `A nota de atuação deve ter no máximo ${MAX_ESTABLISHMENT_NOTE_LEN} caracteres.`
    );
  }
  return clean;
}

export type EstablishmentReportGranularity = 'month' | 'year';

export interface EstablishmentReportBucket {
  /** 'YYYY-MM' (modo mês) ou 'YYYY' (modo ano) */
  key: string;
  /** Ex.: 'Jan/2026' ou '2026' */
  label: string;
  /** Ex.: 'Jan' ou '2026' */
  shortLabel: string;
  /** Total de registros vinculados no período (resolvidas + naoResolvidas + pendentesHoje + foraPerimetro) */
  ocorrencias: number;
  /** Registros efetivamente dentro do perímetro (ocorrencias - foraPerimetro) */
  noPerimetro: number;
  /** Administração atuou dentro do dia */
  resolvidas: number;
  /** Passou de 23:59 sem atuação */
  naoResolvidas: number;
  /** Ainda dentro do prazo de hoje (até 23:59) */
  pendentesHoje: number;
  /** Marcadas como fora do perímetro */
  foraPerimetro: number;
  /** % de atuação sobre ocorrências encerradas no perímetro: resolvidas / (resolvidas + naoResolvidas) */
  taxaResolucaoPct: number | null;
}

export interface EstablishmentFloorReportRow {
  piso: string;
  ocorrencias: number;
  resolvidas: number;
  naoResolvidas: number;
  pendentesHoje: number;
}

export interface EstablishmentReportData {
  granularity: EstablishmentReportGranularity;
  selectedYear: number;
  availableYears: number[];
  buckets: EstablishmentReportBucket[];
  totals: {
    ocorrencias: number;
    noPerimetro: number;
    resolvidas: number;
    naoResolvidas: number;
    pendentesHoje: number;
    foraPerimetro: number;
    taxaResolucaoPct: number | null;
    avgResponseMinutes: number | null;
  };
  floorsBreakdown: EstablishmentFloorReportRow[];
}

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez'
] as const;

/** Extrai { year, month (1..12) } no fuso oficial de Brasília (America/Sao_Paulo). */
export function extractEstablishmentYearMonthBrt(
  dateLike: string | number | Date | null | undefined
): { year: number; month: number } | null {
  const dayKey = getBrazilDayKey(dateLike);
  if (!dayKey || dayKey.length < 7) return null;
  const year = Number(dayKey.slice(0, 4));
  const month = Number(dayKey.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, month };
}

function classifyEstablishmentReportOutcome(
  incident: Record<string, any>,
  now: Date
): 'resolvida' | 'nao_resolvida' | 'pendente' | 'fora_perimetro' | 'ignore' {
  const rawStatus = String(incident.estabelecimento_status || '').trim().toLowerCase();
  if (rawStatus === 'fora_perimetro') return 'fora_perimetro';
  const pubState = resolveEstablishmentPublicState(incident, now);
  if (pubState === 'atuou') return 'resolvida';
  if (pubState === 'sem_atuacao') return 'nao_resolvida';
  if (pubState === 'notificada') return 'pendente';
  return 'ignore';
}

function createEmptyReportBucket(
  key: string,
  label: string,
  shortLabel: string
): EstablishmentReportBucket {
  return {
    key,
    label,
    shortLabel,
    ocorrencias: 0,
    noPerimetro: 0,
    resolvidas: 0,
    naoResolvidas: 0,
    pendentesHoje: 0,
    foraPerimetro: 0,
    taxaResolucaoPct: null
  };
}

function finalizeReportBucket(bucket: EstablishmentReportBucket): EstablishmentReportBucket {
  bucket.ocorrencias =
    bucket.resolvidas + bucket.naoResolvidas + bucket.pendentesHoje + bucket.foraPerimetro;
  bucket.noPerimetro = bucket.resolvidas + bucket.naoResolvidas + bucket.pendentesHoje;
  const closed = bucket.resolvidas + bucket.naoResolvidas;
  bucket.taxaResolucaoPct = closed > 0 ? Math.round((bucket.resolvidas / closed) * 100) : null;
  return bucket;
}

/**
 * Agrega as ocorrências de um estabelecimento parceiro por mês (de um ano) ou por ano,
 * devolvendo série cronológica pronta para gráfico de linha + totais + ranking de pisos.
 */
export function buildEstablishmentReport(
  incidents: ReadonlyArray<Record<string, any>>,
  options?: {
    granularity?: EstablishmentReportGranularity;
    year?: number;
    now?: Date;
  }
): EstablishmentReportData {
  const now = options?.now ?? new Date();
  const nowYm = extractEstablishmentYearMonthBrt(now) ?? {
    year: now.getFullYear(),
    month: now.getMonth() + 1
  };
  const granularity: EstablishmentReportGranularity =
    options?.granularity === 'year' ? 'year' : 'month';

  const yearsSet = new Set<number>([nowYm.year]);
  const parsedItems: Array<{
    inc: Record<string, any>;
    year: number;
    month: number;
    outcome: 'resolvida' | 'nao_resolvida' | 'pendente' | 'fora_perimetro';
  }> = [];

  for (const inc of incidents || []) {
    if (!inc) continue;
    const outcome = classifyEstablishmentReportOutcome(inc, now);
    if (outcome === 'ignore') continue;
    const refDate = inc.data || inc.timestamp || inc.estabelecimento_notificada_em;
    const ym = extractEstablishmentYearMonthBrt(refDate);
    if (!ym) continue;
    yearsSet.add(ym.year);
    parsedItems.push({ inc, year: ym.year, month: ym.month, outcome });
  }

  const availableYears = Array.from(yearsSet).sort((a, b) => b - a);
  const requestedYear = Number(options?.year);
  const selectedYear =
    Number.isFinite(requestedYear) && yearsSet.has(requestedYear)
      ? requestedYear
      : availableYears[0] ?? nowYm.year;

  const bucketMap = new Map<string, EstablishmentReportBucket>();
  if (granularity === 'month') {
    for (let m = 1; m <= 12; m++) {
      const key = `${selectedYear}-${String(m).padStart(2, '0')}`;
      const shortLabel = MONTH_SHORT_PT[m - 1] ?? String(m);
      bucketMap.set(key, createEmptyReportBucket(key, `${shortLabel}/${selectedYear}`, shortLabel));
    }
  } else {
    const ascYears = Array.from(yearsSet).sort((a, b) => a - b);
    for (const y of ascYears) {
      const key = String(y);
      bucketMap.set(key, createEmptyReportBucket(key, key, key));
    }
  }

  let totalResolvidas = 0;
  let totalNaoResolvidas = 0;
  let totalPendentes = 0;
  let totalFora = 0;
  let totalResponseMinutes = 0;
  let responseCount = 0;
  const floorsMap = new Map<string, EstablishmentFloorReportRow>();

  for (const item of parsedItems) {
    if (granularity === 'month' && item.year !== selectedYear) continue;
    const bucketKey =
      granularity === 'month'
        ? `${item.year}-${String(item.month).padStart(2, '0')}`
        : String(item.year);
    const bucket = bucketMap.get(bucketKey);
    if (!bucket) continue;

    if (item.outcome === 'resolvida') {
      bucket.resolvidas++;
      totalResolvidas++;
      const start = new Date(item.inc.data || item.inc.timestamp).getTime();
      const end = new Date(item.inc.estabelecimento_atuou_em || '').getTime();
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
        totalResponseMinutes += Math.max(1, (end - start) / 60000);
        responseCount++;
      }
    } else if (item.outcome === 'nao_resolvida') {
      bucket.naoResolvidas++;
      totalNaoResolvidas++;
    } else if (item.outcome === 'pendente') {
      bucket.pendentesHoje++;
      totalPendentes++;
    } else if (item.outcome === 'fora_perimetro') {
      bucket.foraPerimetro++;
      totalFora++;
    }

    if (item.outcome !== 'fora_perimetro') {
      const floorLabel = sanitizeEstablishmentFloorLabel(item.inc.estabelecimento_piso);
      if (floorLabel) {
        let row = floorsMap.get(floorLabel);
        if (!row) {
          row = {
            piso: floorLabel,
            ocorrencias: 0,
            resolvidas: 0,
            naoResolvidas: 0,
            pendentesHoje: 0
          };
          floorsMap.set(floorLabel, row);
        }
        row.ocorrencias++;
        if (item.outcome === 'resolvida') row.resolvidas++;
        else if (item.outcome === 'nao_resolvida') row.naoResolvidas++;
        else if (item.outcome === 'pendente') row.pendentesHoje++;
      }
    }
  }

  const buckets = Array.from(bucketMap.values()).map(finalizeReportBucket);
  const totalOcorrencias = totalResolvidas + totalNaoResolvidas + totalPendentes + totalFora;
  const totalNoPerimetro = totalResolvidas + totalNaoResolvidas + totalPendentes;
  const totalClosed = totalResolvidas + totalNaoResolvidas;
  const taxaResolucaoPct =
    totalClosed > 0 ? Math.round((totalResolvidas / totalClosed) * 100) : null;
  const avgResponseMinutes =
    responseCount > 0 ? Math.max(1, Math.round(totalResponseMinutes / responseCount)) : null;

  const floorsBreakdown = Array.from(floorsMap.values()).sort(
    (a, b) => b.ocorrencias - a.ocorrencias || a.piso.localeCompare(b.piso, 'pt-BR')
  );

  return {
    granularity,
    selectedYear,
    availableYears,
    buckets,
    totals: {
      ocorrencias: totalOcorrencias,
      noPerimetro: totalNoPerimetro,
      resolvidas: totalResolvidas,
      naoResolvidas: totalNaoResolvidas,
      pendentesHoje: totalPendentes,
      foraPerimetro: totalFora,
      taxaResolucaoPct,
      avgResponseMinutes
    },
    floorsBreakdown
  };
}
