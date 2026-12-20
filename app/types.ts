export interface Geolocation {
  latitude: number;
  longitude: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  angle?: number;
}

export interface GeminiSensitiveContentResponse {
  plates?: BoundingBox[];
  faces?: BoundingBox[];
}

export interface IncidentAnalysisResult {
  isAiGenerated?: boolean;
  hasVehicle: boolean;
  isAppropriate: boolean;
  possibleCredential?: boolean;
  isRearView?: boolean;
  isUrbanEnvironment?: boolean;
  hasTrafficInfractionVehicle?: boolean;
  urbanDescription?: string;
  rejectionReason: string;
  plates: BoundingBox[];
  faces: BoundingBox[];
  verification?: string;
  vehiclePlate?: string;
  apiError?: boolean;
}

export interface SecondTrafficPhotoAnalysisResult {
  isAiGenerated?: boolean;
  isAppropriate: boolean;
  possibleCredential?: boolean;
  vehiclePlate: string;
  plates: BoundingBox[];
  faces: BoundingBox[];
  rejectionReason: string;
  apiError?: boolean;
}

export interface DuplicateComparisonResult {
  isPossibleDuplicate: boolean;
  confidence?: 'alta' | 'media' | 'baixa' | string;
  reason?: string;
  apiError?: boolean;
}

export interface ReportedIncident {
  id?: string;
  maskedImageUrl: string;
  fotoUrl?: string;
  fotoUrl2?: string;
  fotosUrls?: string[];
  timestamp: number | string | Date;
  latitude: number;
  longitude: number;
  geohash?: string;
  natureza?: string;
  descricao?: string;
  cidade?: string;
  estado?: string;
  /** Cidade normalizada (minúsculas, sem acento, espaços colapsados) — ver `normalizeCityKey`. */
  cidade_key?: string;
  /** Sigla da UF em maiúsculas — ver `normalizeStateKey`. */
  estado_key?: string;
  rua?: string;
  bairro?: string;
  endereco_corrigido_em?: string;
  classificacao?: 'A' | 'B' | 'C' | string;
  verificacao?: 'exclusiva' | 'transferencia' | 'pedestre' | 'rampa' | '' | string;
  description?: string;
  ativo?: boolean;
  motivo_denuncia?: string;
  /** Ocorrência reportada pela comunidade: segue no mapa com a foto oculta até a moderação. */
  em_revisao_denuncia?: boolean;
  data_revisao_denuncia?: string;
  possivel_credencial?: boolean;
  resolvido_em_validacao?: boolean;
  status_resolucao?: string;
  resolvido?: boolean;
  foto_resolucao?: string;
  descricao_resolucao?: string;
  data_resolucao?: string;
  resolvido_por?: string;
  possivel_duplicidade?: boolean;
  duplicidade_de_id?: string;
  rotulo_duplicidade?: string;
  /** Parceria de Estabelecimentos: vínculo interno e estado público (selos genéricos). */
  estabelecimento_id?: string;
  estabelecimento_status?: '' | 'notificada' | 'atuou' | 'fora_perimetro' | string;
  estabelecimento_notificada_em?: string;
  estabelecimento_atuou_em?: string;
  estabelecimento_nota?: string;
  estabelecimento_foto_url?: string;
  estabelecimento_fora_motivo?: string;
  estabelecimento_fora_em?: string;
  estabelecimento_match_distancia_m?: number;
  estabelecimento_piso?: string;
  groupItems?: ReportedIncident[];
}


