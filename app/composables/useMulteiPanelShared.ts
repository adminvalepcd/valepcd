import { inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import type {
  IncidentNatureza,
  IncidentVerificacao,
  MulteiPanelUserProfile
} from '~/services/firebaseService';
import type { PanelIconName } from '~/components/multei/panel/PanelIcon.vue';
import type { ResolutionAlertDispatchResult } from '~/services/multeiResolutionAlerts';

export interface PanelLightboxPhoto {
  url: string;
  alt: string;
  caption?: string;
}

export interface PanelCategoryMeta {
  isUrbana: boolean;
  label: string;
  shortLabel: string;
  pillClass: 'pill-transito' | 'pill-urbana';
  icon: PanelIconName;
}

/**
 * Contexto compartilhado entre a casca do Painel do Multei (pages/multei/painel.vue)
 * e os componentes de cada aba (components/multei/panel/* e InstagramPublisherTab.vue).
 */
export interface MulteiPanelSharedContext {
  userProfile: Ref<MulteiPanelUserProfile | null>;
  isAdminRole: ComputedRef<boolean>;
  announceSr: (msg: string) => void;
  /**
   * Abre o lightbox (diálogo acessível com zoom 1×/2×, navegação Anterior/Próxima,
   * foco retido, Esc e retorno do foco). Aceita uma URL + alt contextual ou uma lista de fotos.
   */
  openPanelLightbox: (
    urlOrPhotos?: string | PanelLightboxPhoto[],
    altOrIndex?: string | number
  ) => void;
  openMulteiLocationModalFor: (target: any) => Promise<void>;
  /** Registra função que indica se a aba possui rascunho ou operação crítica em andamento (F37). */
  registerDirtyChecker?: (key: string, checker: () => boolean) => () => void;
  /** Abre diretamente a aba "Resoluções de cidadãos" focando o registro vinculado à ocorrência (F33). */
  openResolutionForOccurrence?: (ocorrenciaId: string) => void;
}

const MULTEI_PANEL_SHARED_KEY: InjectionKey<MulteiPanelSharedContext> = Symbol('multei-panel-shared');

export const provideMulteiPanelShared = (ctx: MulteiPanelSharedContext): MulteiPanelSharedContext => {
  provide(MULTEI_PANEL_SHARED_KEY, ctx);
  return ctx;
};

export const useMulteiPanelShared = (): MulteiPanelSharedContext => {
  const ctx = inject(MULTEI_PANEL_SHARED_KEY, null);
  if (!ctx) {
    throw new Error('[painel] useMulteiPanelShared() precisa ser usado dentro do Painel do Multei.');
  }
  return ctx;
};

export const useOptionalMulteiPanelShared = (): MulteiPanelSharedContext | null => {
  return inject(MULTEI_PANEL_SHARED_KEY, null);
};

/** Validação estrita de coordenadas (aceita latitude/longitude 0°, como Macapá/AP — F67). */
export const hasPanelCoords = (lat: unknown, lng: unknown): boolean => {
  if (lat === null || lat === undefined || lat === '') return false;
  if (lng === null || lng === undefined || lng === '') return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return Number.isFinite(nLat) && Number.isFinite(nLng) && Math.abs(nLat) <= 90 && Math.abs(nLng) <= 180;
};

export const formatPanelCoords = (lat: unknown, lng: unknown, digits = 5): string => {
  if (!hasPanelCoords(lat, lng)) return '—';
  return `${Number(lat).toFixed(digits)}, ${Number(lng).toFixed(digits)}`;
};

export const normalizePanelSearch = (value: unknown): string => {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
};

export const getPanelCategoryMeta = (natureza?: unknown): PanelCategoryMeta => {
  const raw = normalizePanelSearch(natureza);
  const isUrbana = raw === 'urbana' || raw.includes('mobilidade') || raw.includes('calcada');
  if (isUrbana) {
    return {
      isUrbana: true,
      label: 'Mobilidade urbana',
      shortLabel: 'Mobilidade',
      pillClass: 'pill-urbana',
      icon: 'accessibility'
    };
  }
  return {
    isUrbana: false,
    label: 'Infração de trânsito',
    shortLabel: 'Trânsito',
    pillClass: 'pill-transito',
    icon: 'car'
  };
};

export const INCIDENT_NATUREZA_OPTIONS: ReadonlyArray<{ value: IncidentNatureza; label: string }> = [
  { value: 'infracao_veicular', label: 'Infração de trânsito' },
  { value: 'urbana', label: 'Mobilidade urbana' }
];

export const INCIDENT_VERIFICACAO_OPTIONS: ReadonlyArray<{ value: IncidentVerificacao; label: string }> = [
  { value: '', label: 'Não especificado' },
  { value: 'exclusiva', label: 'Vaga exclusiva' },
  { value: 'transferencia', label: 'Área de transferência obstruída' },
  { value: 'pedestre', label: 'Faixa de pedestres' },
  { value: 'rampa', label: 'Rampa obstruída' }
];

export const formatPanelVerificacao = (verificacao?: unknown): string => {
  const ver = normalizePanelSearch(verificacao);
  if (!ver) return '';
  const verMap: Record<string, string> = {
    exclusiva: 'Vaga exclusiva',
    'vaga exclusiva': 'Vaga exclusiva',
    transferencia: 'Área de transferência obstruída',
    pedestre: 'Faixa de pedestres',
    'faixa de pedestres': 'Faixa de pedestres',
    rampa: 'Rampa obstruída',
    'rampa obstruida': 'Rampa obstruída'
  };
  return verMap[ver] || String(verificacao).trim();
};

/** Traduz classificação de origem da foto (A/B/C) e enquadramento da IA para texto humano (F28). */
export const formatPanelClassification = (classificacao?: unknown, verificacao?: unknown): string => {
  const cls = String(classificacao ?? '').trim().toUpperCase();

  const clsMap: Record<string, string> = {
    A: 'Classe A (câmera no local ou EXIF recente e próximo)',
    B: 'Classe B (EXIF parcial ou número ajustado manualmente)',
    C: 'Classe C (galeria sem EXIF recente e próximo)'
  };

  const parts = [
    cls ? clsMap[cls] || `Classe ${cls}` : '',
    formatPanelVerificacao(verificacao)
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(' · ') : 'Registro padrão';
};

export const formatPanelUpdatedAt = (date?: Date | string | number | null): string => {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const hhmm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `Atualizado às ${hhmm}`;
};

export const formatResolutionAlertFeedback = (
  result: ResolutionAlertDispatchResult | null | undefined,
  actionLabel: string
): { tone: 'success' | 'warning'; message: string } => {
  if (!result) {
    return { tone: 'success', message: `${actionLabel}.` };
  }
  if (result.falhou) {
    const partial = result.enviados > 0
      ? ` ${result.enviados} aviso(s) por e-mail foram enviados antes da falha.`
      : '';
    return {
      tone: 'warning',
      message: `${actionLabel}, mas não foi possível concluir o envio dos avisos por e-mail aos cidadãos inscritos.${partial}`
    };
  }
  if (result.enviados > 0) {
    const suffix = result.pendentes ? ' Outros envios continuam em processamento.' : '';
    return {
      tone: 'success',
      message: `${actionLabel}. ${result.enviados} cidadão(s) notificado(s) por e-mail.${suffix}`
    };
  }
  if (result.pendentes) {
    return {
      tone: 'success',
      message: `${actionLabel}. Os avisos por e-mail aos inscritos estão em processamento.`
    };
  }
  return {
    tone: 'success',
    message: `${actionLabel}. Nenhum cidadão aguardava aviso por e-mail para esta ocorrência.`
  };
};

export const getPanelDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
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
};

export const formatPanelIncidentLocation = (item: any) => {
  if (!item) return '';
  const cityState = [item.cidade, item.estado].filter(Boolean).join('/');
  const streetPart = [item.rua, item.bairro].filter(Boolean).join(' - ');
  if (streetPart && cityState) return `${streetPart} (${cityState})`;
  return streetPart || cityState || (hasPanelCoords(item.latitude, item.longitude)
    ? `Lat ${Number(item.latitude).toFixed(4)}, Lng ${Number(item.longitude).toFixed(4)}`
    : 'Local não informado');
};

export const formatPanelDateTime = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};
