/**
 * Catálogos, tipos e constantes do Multei Run HD (pixel art em sprites, cena lógica de 270 px de altura).
 */

export type MulteiRunGenderId = 'masculino' | 'feminino' | 'neutro';

export type MulteiRunProfileId =
  | 'cadeira_rodas'
  | 'protese_perna'
  | 'muleta'
  | 'nanismo'
  | 'baixa_visao'
  | 'braco_sem'
  | 'braco_com'
  | 'deficiencia_oculta';

export type MulteiRunSkinId = 'claro' | 'medio' | 'marrom' | 'escuro';

export interface MulteiRunGender {
  id: MulteiRunGenderId;
  label: string;
  /** Prefixo da folha de sprites (char_<prefixo><perfil>) */
  sheetPrefix: '' | 'fem_' | 'nb_';
  /** Cor da camiseta aplicada pela troca de paleta */
  shirt: string;
}

export interface MulteiRunProfile {
  id: MulteiRunProfileId;
  label: string;
  hint: string;
  /** dica curta mostrada no Guia rápido para este personagem */
  guideTip: string;
}

export interface MulteiRunSkin {
  id: MulteiRunSkinId;
  label: string;
  color: string;
}

export const MULTEI_RUN_GENDERS: readonly MulteiRunGender[] = [
  { id: 'feminino', label: 'Feminino', sheetPrefix: 'fem_', shirt: '#86007D' },
  { id: 'masculino', label: 'Masculino', sheetPrefix: '', shirt: '#395780' },
  { id: 'neutro', label: 'Não binário', sheetPrefix: 'nb_', shirt: '#0F766E' }
];

export const MULTEI_RUN_SKINS: readonly MulteiRunSkin[] = [
  { id: 'claro', label: 'Pele clara', color: '#EBC3A0' },
  { id: 'medio', label: 'Pele média', color: '#C98B5E' },
  { id: 'marrom', label: 'Pele marrom', color: '#9A5F3A' },
  { id: 'escuro', label: 'Pele escura', color: '#5E3A24' }
];

export const MULTEI_RUN_PROFILES: readonly MulteiRunProfile[] = [
  {
    id: 'cadeira_rodas',
    label: 'Cadeira de rodas',
    hint: 'Escada, esquina sem rebaixamento, piso tátil quebrado e buraco em toda a calçada bloqueiam até você denunciar. Na rampa: 40% mais lento subindo e 10% mais rápido descendo.',
    guideTip: 'Escada, esquina sem rampa, piso tátil quebrado e buraco na calçada inteira bloqueiam até você denunciar.'
  },
  {
    id: 'protese_perna',
    label: 'Prótese na perna',
    hint: '10% mais lento no geral e 40% mais lento na escada. Esquina sem rebaixamento bloqueia até você denunciar.',
    guideTip: 'Esquina sem rampa bloqueia até você denunciar, e a escada deixa você mais lento.'
  },
  {
    id: 'muleta',
    label: 'Perna amputada com muleta',
    hint: '20% mais lento no geral e mais 20% na escada. Piso tátil quebrado tira 1 vida e esquina sem rebaixamento bloqueia até você denunciar.',
    guideTip: 'Piso tátil quebrado faz a muleta escorregar e tira uma vida. Esquina sem rampa bloqueia até você denunciar.'
  },
  {
    id: 'nanismo',
    label: 'Nanismo',
    hint: '20% mais lento no geral e mais 20% na escada. Esquina sem rebaixamento bloqueia até você denunciar.',
    guideTip: 'Esquina sem rampa bloqueia até você denunciar, e a escada deixa você mais lento.'
  },
  {
    id: 'baixa_visao',
    label: 'Baixa visão',
    hint: 'Mais rápido seguindo o piso tátil e 15% mais lento fora dele. Piso tátil quebrado sem denúncia tira 1 vida.',
    guideTip: 'Siga o piso tátil: quebrado e sem denúncia, ele tira uma vida.'
  },
  {
    id: 'braco_sem',
    label: 'Braço amputado sem prótese',
    hint: 'Leva mais tempo para registrar no Multei.',
    guideTip: 'Registrar no Multei leva mais tempo: denuncie com antecedência.'
  },
  {
    id: 'braco_com',
    label: 'Braço amputado com prótese',
    hint: 'Leva mais tempo para registrar no Multei.',
    guideTip: 'Registrar no Multei leva mais tempo: denuncie com antecedência.'
  },
  {
    id: 'deficiencia_oculta',
    label: 'Deficiência oculta',
    hint: 'Cordão de girassol no pescoço: nem toda deficiência é visível. Leva mais tempo para registrar no Multei.',
    guideTip: 'Nem toda deficiência é visível. Registrar leva mais tempo: denuncie com antecedência.'
  }
];

/** Perfis que não conseguem descer ou subir o meio-fio sem rebaixamento */
export const CURB_BLOCKED_PROFILES: readonly MulteiRunProfileId[] = [
  'cadeira_rodas',
  'muleta',
  'protese_perna',
  'nanismo'
];

/** Perfis com tempo extra para concluir a denúncia */
export const SLOW_REPORT_PROFILES: readonly MulteiRunProfileId[] = [
  'braco_sem',
  'braco_com',
  'deficiencia_oculta'
];

export const characterSheetKey = (gender: MulteiRunGender, profile: MulteiRunProfile) =>
  `char_${gender.sheetPrefix}${profile.id}`;

/**
 * Quadros usados no ciclo de caminhada de cada folha. Algumas folhas têm quadros descartados
 * (ex.: muleta na mão errada ou braço extra no quadro de passagem).
 */
export function walkCycleFor(sheetKey: string): readonly number[] {
  // muleta: 8 frames montados a partir do frame aprovado (perna, muleta e braços em fase oposta)
  if (sheetKey.endsWith('_muleta')) return CYCLE_8;
  // demais perfis: 12 desenhos por ciclo (timing + slow in/out + overlapping action)
  return CYCLE_12;
}
const CYCLE_8 = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const CYCLE_12 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

/** Frame da pose com o celular (registro no Multei): sempre o último da folha. */
export function reportFrameFor(sheetKey: string): number {
  return walkCycleFor(sheetKey).length;
}

/** Personagem de apoio que aparece parado no piso tátil (só para o perfil de baixa visão) */
export const NPC_SHEET_KEY = 'char_fem_braco_com';

// ---------------------------------------------------------------------------
// Cena lógica
// ---------------------------------------------------------------------------
export const SCENE_H = 270;
export const SCENE_W_LANDSCAPE = 480;
export const SCENE_W_PORTRAIT = 360;

/** Topo da calçada (a calçada tem 84 px e vai até a borda inferior com o meio-fio) */
export const GROUND_TOP = 186;
/** Topo da faixa de asfalto ao fundo */
export const STREET_TOP = 158;
/** Linha dos pés em cada faixa da calçada */
export const LANE_FEET: readonly [number, number] = [GROUND_TOP + 44, GROUND_TOP + 66];
/** Base dos carros estacionados e do trânsito */
export const PARKED_BASE = STREET_TOP + 36;
export const TRAFFIC_BASE = STREET_TOP + 22;

export const BASE_SPEED = 92;
/** quanto os pés descem (px) ao atravessar a rua na esquina */
export const CURB_DROP_PX = 7;
/** pausa ao registrar no Multei: a pessoa para para fotografar (s) */
export const REPORT_STOP_SECONDS = 0.45;
export const ROUND_SECONDS = 120;

/** A rua anda junto com a calçada para as esquinas (faixa de pedestres) ficarem alinhadas com a falta de carros */
export const STREET_PARALLAX = 1;
export const NEAR_PARALLAX = 0.45;
export const FAR_PARALLAX = 0.18;

export type LaneIndex = 0 | 1;

// ---------------------------------------------------------------------------
// Entidades
// ---------------------------------------------------------------------------
export type GroundObstacleType =
  | 'pothole'
  | 'hole_full'
  | 'tactile'
  | 'bridge_stairs'
  | 'bridge_ramp'
  | 'crosswalk'
  | 'scooter'
  | 'bin'
  | 'person'
  /** pessoa de patinete andando sobre o piso tátil: não é denúncia, só dá para desviar */
  | 'rider';

export interface GroundObstacle {
  id: number;
  type: GroundObstacleType;
  /** posição na tela (px lógicos) da borda esquerda */
  x: number;
  w: number;
  /** faixa ocupada: 0 piso tátil, 1 meio-fio ou 'both' para a calçada inteira */
  lane: LaneIndex | 'both';
  /** denunciado e corrigido */
  fixed: boolean;
  /** já tirou vida ou aplicou penalidade */
  hit: boolean;
  /** esquina: começa com rebaixamento azul */
  hasRamp?: boolean;
  /** tempo restante da animação de correção (estilhaços) */
  fixAnim?: number;
  /** ponto de denúncia já avisado ao passar por ele */
  warned?: boolean;
  /** velocidade própria (px/s, para a esquerda), usada pela pessoa de patinete */
  speed?: number;
  /** trilha de pegadas (Selos de Acessibilidade) na faixa segura antes do obstáculo */
  trail?: boolean;
  /** já contabilizado como barreira perdida */
  missed?: boolean;
  /** fade in (s) ao entrar depois do Modo Especial */
  fadeIn?: number;
  /** fade out (s): removido pelo Modo Especial, só visual */
  fadeOut?: number;
}

export interface ParkedSlot {
  id: number;
  x: number;
  w: number;
  pcd: boolean;
  car: number | null;
  credential: boolean;
  reported: boolean;
  hit: boolean;
  /** já avaliado ao passar pelo personagem (Respeito Confirmado ou vaga perdida) */
  judged?: boolean;
}

export interface TrafficCar {
  x: number;
  model: number;
  speed: number;
  /** distância percorrida, usada para girar as rodas */
  dist: number;
}

/** Os carros em movimento ficam na faixa mais distante: desenhados menores que os estacionados */
export const TRAFFIC_SCALE = 0.72;
/** Centro das rodas (x local, y local) e raio de cada modelo de cars_traffic, em px do sprite */
export const TRAFFIC_WHEELS: ReadonlyArray<{ xs: [number, number]; y: number; r: number }> = [
  { xs: [33, 118], y: 55, r: 11.5 },
  { xs: [22, 107], y: 55, r: 11.5 },
  { xs: [27, 113], y: 55, r: 11.5 }
];

export interface TimeBonus {
  x: number;
  lane: LaneIndex;
  collected: boolean;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface ReportBeam {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  life: number;
}

export interface Butterfly {
  x: number;
  /** 1ª ou 2ª chance de coleta */
  chance: 1 | 2;
  /** fade out (s) quando some; null enquanto está ativa */
  fade: number | null;
}

export interface SpecialMode {
  /** segundos restantes (tempo real) */
  t: number;
  /** segundos desde o início (transição visual) */
  elapsed: number;
  /** px até o próximo colecionável */
  spawnIn: number;
  heartSpawned: boolean;
}

export type CollectibleKind = 0 | 1 | 2 | 'heart';

export interface Collectible {
  x: number;
  lane: LaneIndex;
  kind: CollectibleKind;
  collected: boolean;
  /** fade out (s) no fim do Modo Especial */
  fade: number | null;
}

export interface PendingObstacle {
  type: GroundObstacleType;
  lane: LaneIndex | 'both';
  hasRamp?: boolean;
}

/** Foguete na pista: libera o power-up do personagem */
export interface Rocket {
  x: number;
  lane: LaneIndex;
  fade: number | null;
}

export interface PowerUp {
  /** segundos restantes */
  t: number;
  /** segundos desde a coleta (antecipação, surgimento e efeitos) */
  elapsed: number;
  reduced: boolean;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

export const ROCKET_HITS = 12;
export const ROCKET_COOLDOWN = 30;
export const POWER_SECONDS = 7;
export const POWER_CLOCK_RATE = 0.5;
/** agachada de antecipação antes de o equipamento surgir (s) */
export const POWER_ANTICIPATION = 0.2;
/** aviso de fim: o equipamento pisca (s) */
export const POWER_WARNING = 1.5;

export const POWER_NAMES: Record<MulteiRunProfileId, string> = {
  cadeira_rodas: 'Propulsor!',
  protese_perna: 'Lâmina de corrida!',
  muleta: 'Lâmina de corrida!',
  nanismo: 'Drone no ar!',
  baixa_visao: 'Sonar ligado!',
  braco_sem: 'Tablet automático!',
  braco_com: 'Foto com a palma!',
  deficiencia_oculta: 'Foco total!'
};

/** Explicação curta na polaroide do 1º foguete da partida */
export const POWER_TIPS: Record<MulteiRunProfileId, string> = {
  cadeira_rodas: 'Velocidade cheia até na rampa, sem parar para fotografar.',
  protese_perna: 'Corra sem lentidão, nem na escada, e fotografe sem parar.',
  muleta: 'Corra sem lentidão, nem na escada, e fotografe sem parar.',
  nanismo: 'O drone fotografa sozinho os alvos das duas faixas.',
  baixa_visao: 'O sonar registra sozinho o que está na sua faixa. Piso quebrado ainda tira vida!',
  braco_sem: 'O tablet registra sozinho o que está na sua faixa.',
  braco_com: 'Registre na hora, sem parar, e acerte a Foto Perfeita com mais folga.',
  deficiencia_oculta: 'Só registra o que é denúncia, na hora e sem parar.'
};
/** duração da polaroide do power-up e tempo mínimo antes de poder pular (s) */
export const POWER_INTRO_SECONDS = 5;
export const POWER_INTRO_MIN = 0.8;

/** Perfis que registram sozinhos no ponto ideal durante o power-up */
export const AUTO_POWER_PROFILES: readonly MulteiRunProfileId[] = ['nanismo', 'baixa_visao', 'braco_sem'];
/** Perfis que perdem qualquer lentidão durante o power-up */
export const FAST_POWER_PROFILES: readonly MulteiRunProfileId[] = ['cadeira_rodas', 'protese_perna', 'muleta'];

/** Folha usada durante o power-up; null quando o efeito é só sobreposto (cadeira e baixa visão) */
export function powerSheetKey(gender: MulteiRunGender, profile: MulteiRunProfile): string | null {
  const g = gender.sheetPrefix;
  switch (profile.id) {
    case 'protese_perna':
    case 'muleta':
      return `pu_${g}blade`;
    case 'nanismo':
      return `pu_${g}drone_walk`;
    case 'braco_sem':
      return `pu_${g}ipad`;
    case 'braco_com':
      return `pu_${g}arm`;
    case 'deficiencia_oculta':
      return `pu_${g}muffs`;
    default:
      return null;
  }
}

/** Regras do combo e do Modo Especial (fáceis de ajustar) */
export const COMBO_STEP = 3;
export const COMBO_MAX = 3;
export const BUTTERFLY_HITS = 6;
export const SPECIAL_SECONDS = 7;
export const SPECIAL_CLOCK_RATE = 0.5;
export const SPECIAL_ITEM_BASE = 10;
export const SPECIAL_ITEM_BONUS_MULT = 2;
/** no último minuto, cada colecionável do Modo Especial também devolve tempo (s) */
export const SPECIAL_ITEM_TIME = 1;
export const SPECIAL_ITEM_TIME_BELOW = 60;
export const EXTRA_LIFE_EVERY = 1000;
export const MAX_LIVES = 3;
export const PERFECT_BONUS = 5;
/** distância (px) entre o personagem e o ponto de contato da barreira na Foto Perfeita */
export const PERFECT_DISTANCE = 52;
export const PERFECT_TOLERANCE = 10;
export const POLAROID_SECONDS = 3;
export const POLAROID_FADE = 0.3;
/** tempo extra de registro dos perfis com atraso (s) */
export const SLOW_REPORT_SECONDS = 0.25;
export const OBSTACLE_FADE_OUT = 0.3;
export const OBSTACLE_FADE_IN = 0.8;

export interface MulteiRunState {
  sceneW: number;
  timeLeft: number;
  lives: number;
  score: number;
  distance: number;
  mobCount: number;
  trafCount: number;
  wrongCount: number;
  /** acertos seguidos (denúncias corretas + Respeito Confirmado) */
  streak: number;
  /** maior sequência da partida */
  maxStreak: number;
  /** maior multiplicador alcançado */
  maxMult: number;
  /** denúncias corretas e total de denúncias feitas (precisão) */
  correctReports: number;
  totalReports: number;
  /** acertos desde o último reset/Modo Especial: em 6 surge a borboleta */
  butterflyProgress: number;
  butterfly: Butterfly | null;
  /** borboleta perdida esperando para reaparecer (s) */
  butterflyRespawnIn: number;
  special: SpecialMode | null;
  /** acertos seguidos desde o último power-up: em 12 surge o foguete */
  rocketProgress: number;
  rocket: Rocket | null;
  /** foguete perdido: espera antes de reaparecer (s) */
  rocketCooldown: number;
  power: PowerUp | null;
  /** polaroide que explica o power-up (1º foguete da partida): pausa jogo e relógio */
  powerIntro: { t: number } | null;
  powerIntroShown: boolean;
  /** pose rápida da palma (braço com prótese no power-up) */
  palm: number;
  sparks: Spark[];
  collectibles: Collectible[];
  /** obstáculos removidos pelo Modo Especial, ainda sumindo em fade out (só visual) */
  ghosts: GroundObstacle[];
  /** polaroide da IA do Multei (1ª denúncia de carro): pausa o jogo e o relógio */
  polaroid: { model: number; t: number } | null;
  polaroidShown: boolean;
  /** próximo obstáculo já sorteado (permite o alerta "!" antes de ele entrar na tela) */
  pending: PendingObstacle | null;
  /** pontuação em que a próxima vida extra é concedida */
  nextLifeAt: number;
  /** relógio de animação (s), corre mesmo com o personagem parado */
  animT: number;
  /** alerta "!" na borda direita (barreira grande chegando) */
  alertOn: boolean;
  scroll: number;
  lane: LaneIndex;
  /** posição vertical animada entre as faixas (0..1) */
  laneT: number;
  playerX: number;
  /** altura extra dos pés sobre passarelas (px) */
  elevation: number;
  /** 0..1: quanto o personagem desceu para o nível da rua ao atravessar na esquina */
  curbDrop: number;
  invuln: number;
  reportPose: number;
  reportPending: number;
  reportTarget: { kind: 'ground'; id: number } | { kind: 'parked'; id: number } | null;
  blocked: boolean;
  walkTime: number;
  /** distância percorrida usada para escolher o quadro da caminhada (pés sem deslizar) */
  walkDist: number;
  moving: boolean;
  nextId: number;
  spawnIn: number;
  parkedSpawnIn: number;
  trafficIn: number;
  bonusIn: number;
  ground: GroundObstacle[];
  parked: ParkedSlot[];
  traffic: TrafficCar[];
  bonuses: TimeBonus[];
  popups: Popup[];
  beams: ReportBeam[];
  /** brilho da tela ao denunciar (desligado com movimento reduzido) */
  flash: number;
}
