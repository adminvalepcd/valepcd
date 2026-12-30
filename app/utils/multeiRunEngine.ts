/**
 * Motor do Multei Run HD: duas faixas na calçada (piso tátil e meio-fio), obstáculos que bloqueiam
 * até a denúncia, esquinas com faixa de pedestres, passarelas com escada ou rampa e vagas PcD ao fundo.
 * Sem dependência de DOM: o componente recebe eventos pelos hooks.
 */
import type { MulteiRunSfxName } from './multeiRunAudio';
import { getFrame } from './multeiRunAssets';
import {
  AUTO_POWER_PROFILES,
  BASE_SPEED,
  BUTTERFLY_HITS,
  COMBO_MAX,
  COMBO_STEP,
  EXTRA_LIFE_EVERY,
  FAST_POWER_PROFILES,
  MAX_LIVES,
  OBSTACLE_FADE_IN,
  OBSTACLE_FADE_OUT,
  PERFECT_BONUS,
  PERFECT_DISTANCE,
  PERFECT_TOLERANCE,
  POLAROID_FADE,
  POLAROID_SECONDS,
  POWER_ANTICIPATION,
  POWER_CLOCK_RATE,
  POWER_INTRO_MIN,
  POWER_INTRO_SECONDS,
  POWER_NAMES,
  POWER_SECONDS,
  REPORT_STOP_SECONDS,
  ROCKET_COOLDOWN,
  ROCKET_HITS,
  CURB_BLOCKED_PROFILES,
  ROUND_SECONDS,
  SLOW_REPORT_PROFILES,
  SLOW_REPORT_SECONDS,
  SPECIAL_CLOCK_RATE,
  SPECIAL_ITEM_BASE,
  SPECIAL_ITEM_BONUS_MULT,
  SPECIAL_ITEM_TIME,
  SPECIAL_ITEM_TIME_BELOW,
  SPECIAL_SECONDS,
  STREET_PARALLAX,
  type CollectibleKind,
  type GroundObstacle,
  type GroundObstacleType,
  type LaneIndex,
  type MulteiRunProfileId,
  type MulteiRunState,
  type ParkedSlot,
  type PendingObstacle
} from './multeiRunConfig';

export interface EngineHooks {
  sfx: (name: MulteiRunSfxName) => void;
  toast: (msg: string) => void;
  gameOver: (victory: boolean) => void;
  /** Modo Especial ligou/desligou (troca de música) */
  special?: (active: boolean) => void;
  /** power-up do personagem ligou/desligou (troca de música) */
  power?: (active: boolean) => void;
}

export interface EngineOptions {
  profile: MulteiRunProfileId;
  reducedMotion: boolean;
  /** modo vitrine (tela inicial): sem obstáculos, sem relógio e sem dano */
  demo?: boolean;
  hooks: EngineHooks;
}

const PLAYER_HALF = 9;
const CROSSWALK_ROAD_W = 112;
const PARKED_SLOT_W = 122;
const REPORT_RANGE_BACK = 18;
const REPORT_RANGE_AHEAD = 160;

/** De onde sai o feixe da foto em cada equipamento (deslocamento x do personagem, y na faixa do piso tátil) */
const POWER_BEAM: Partial<Record<MulteiRunProfileId, [number, number]>> = {
  nanismo: [16, 178],
  baixa_visao: [8, 226],
  braco_sem: [24, 184],
  braco_com: [18, 182]
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export function bridgeParts(type: 'bridge_stairs' | 'bridge_ramp') {
  const up = getFrame(type, 0);
  const mid = getFrame(type, 1);
  const down = getFrame(type, 2);
  return {
    upW: up?.w ?? 90,
    midW: mid?.w ?? 90,
    downW: down?.w ?? 90,
    h: mid?.h ?? 93
  };
}

/** Largura de cada peça de meio-fio (fim e começo da calçada na esquina) */
export function curbWidth(): number {
  return getFrame('curb_parts', 0)?.w ?? 64;
}

export function crosswalkGeometry(ob: GroundObstacle) {
  const cw = curbWidth();
  return { curbW: cw, roadX: ob.x + cw, roadW: Math.max(40, ob.w - cw * 2) };
}

export function obstacleWidth(type: GroundObstacleType): number {
  switch (type) {
    case 'pothole':
      return getFrame('obstacles_problem', 0)?.w ?? 60;
    case 'hole_full':
      return getFrame('obstacles_problem', 1)?.w ?? 86;
    case 'tactile':
      return getFrame('obstacles_problem', 2)?.w ?? 74;
    case 'scooter':
      return getFrame('obstacles_problem', 4)?.w ?? 58;
    case 'bin':
      return getFrame('obstacles_problem', 5)?.w ?? 34;
    case 'person':
      return 30;
    case 'rider':
      return getFrame('rider', 0)?.w ?? 40;
    case 'crosswalk':
      return curbWidth() * 2 + CROSSWALK_ROAD_W;
    case 'bridge_stairs':
    case 'bridge_ramp': {
      const p = bridgeParts(type);
      return p.upW + p.midW + p.downW - 2;
    }
    default:
      return 60;
  }
}

/** A passarela com escada já denunciada vira rampa acessível */
export const isRampBridge = (ob: GroundObstacle) =>
  ob.type === 'bridge_ramp' || (ob.type === 'bridge_stairs' && ob.fixed);

/** Barreira da calçada que deve ser denunciada (ignora se já tirou vida) */
export function isDenunciavel(ob: GroundObstacle): boolean {
  if (ob.fixed) return false;
  switch (ob.type) {
    case 'pothole':
    case 'hole_full':
    case 'tactile':
    case 'bridge_stairs':
    case 'scooter':
      return true;
    case 'crosswalk':
      return !ob.hasRamp;
    case 'bin':
      return ob.lane === 0;
    default:
      return false;
  }
}

/** Ponto onde o personagem encosta no obstáculo (na esquina é a borda do meio-fio) */
export const contactX = (ob: GroundObstacle) => (ob.type === 'crosswalk' ? crosswalkGeometry(ob).roadX - 8 : ob.x);

/** Onde fica a câmera no chão da Foto Perfeita (posição ideal do personagem para fotografar) */
export const sweetSpotX = (ob: GroundObstacle) => contactX(ob) - PERFECT_DISTANCE;

/** Faixa da câmera no chão: a da barreira (ou o meio, se ocupa a calçada toda) */
export const sweetSpotLane = (ob: GroundObstacle): LaneIndex | 'both' => ob.lane;

export const comboMultiplier = (streak: number) => Math.min(COMBO_MAX, 1 + Math.floor(streak / COMBO_STEP));

/** Barreiras grandes que ganham o alerta "!" antes de entrar na tela */
export function isAlertWorthy(p: PendingObstacle, profile: MulteiRunProfileId): boolean {
  if (p.type === 'bridge_stairs' || p.type === 'bridge_ramp' || p.type === 'hole_full') return true;
  if (p.type === 'crosswalk') return !p.hasRamp && CURB_BLOCKED_PROFILES.includes(profile);
  return false;
}

export function createInitialState(sceneW: number, playerX: number): MulteiRunState {
  return {
    sceneW,
    timeLeft: ROUND_SECONDS,
    lives: 3,
    score: 0,
    distance: 0,
    mobCount: 0,
    trafCount: 0,
    wrongCount: 0,
    streak: 0,
    maxStreak: 0,
    maxMult: 1,
    correctReports: 0,
    totalReports: 0,
    butterflyProgress: 0,
    butterfly: null,
    butterflyRespawnIn: 0,
    special: null,
    rocketProgress: 0,
    rocket: null,
    rocketCooldown: 0,
    power: null,
    powerIntro: null,
    powerIntroShown: false,
    palm: 0,
    sparks: [],
    collectibles: [],
    ghosts: [],
    polaroid: null,
    polaroidShown: false,
    pending: null,
    nextLifeAt: EXTRA_LIFE_EVERY,
    animT: 0,
    alertOn: false,
    scroll: 0,
    lane: 0,
    laneT: 0,
    playerX,
    elevation: 0,
    curbDrop: 0,
    invuln: 0,
    reportPose: 0,
    reportPending: 0,
    reportTarget: null,
    blocked: false,
    walkTime: 0,
    walkDist: 0,
    moving: false,
    nextId: 1,
    spawnIn: 170,
    parkedSpawnIn: 0,
    trafficIn: 1.2,
    bonusIn: 4,
    ground: [],
    parked: [],
    traffic: [],
    bonuses: [],
    popups: [],
    beams: [],
    flash: 0
  };
}

export function createRunEngine(options: EngineOptions) {
  let opts = options;
  let state = createInitialState(480, 90);
  let over = false;
  let stepAccum = 0;

  const playerXFor = (sceneW: number) => (sceneW < 420 ? 64 : 90);

  const newParkedSlot = (x: number): ParkedSlot => {
    // no Modo Especial as vagas ficam regulares (sem infração para denunciar)
    const pcd = !state.special && Math.random() < 0.36;
    let car: number | null = Math.floor(Math.random() * 4);
    let credential = false;
    if (pcd) {
      const roll = Math.random();
      if (roll < 0.15) car = null;
      else credential = roll < 0.55;
    } else if (Math.random() < 0.18) {
      car = null;
    }
    return { id: state.nextId++, x, w: PARKED_SLOT_W, pcd, car, credential, reported: false, hit: false };
  };

  const fillParked = () => {
    state.parked = [];
    for (let x = -30; x < state.sceneW + PARKED_SLOT_W; x += PARKED_SLOT_W) {
      state.parked.push(newParkedSlot(x));
    }
    state.parkedSpawnIn = PARKED_SLOT_W;
  };

  /** Na esquina a rua transversal fica livre: nenhum carro estacionado acima da faixa de pedestres */
  const clearParkedOverCrosswalks = () => {
    for (const ob of state.ground) {
      if (ob.type !== 'crosswalk') continue;
      for (const slot of state.parked) {
        if (slot.x + slot.w > ob.x - 6 && slot.x < ob.x + ob.w + 6) {
          slot.car = null;
          slot.pcd = false;
          slot.credential = false;
        }
      }
    }
  };

  const reset = (sceneW: number) => {
    state = createInitialState(sceneW, playerXFor(sceneW));
    over = false;
    stepAccum = 0;
    fillParked();
  };

  const setSceneW = (sceneW: number) => {
    if (state.sceneW === sceneW) return;
    state.sceneW = sceneW;
    state.playerX = playerXFor(sceneW);
  };

  const setOptions = (next: Partial<EngineOptions>) => {
    opts = { ...opts, ...next };
  };

  const addPopup = (x: number, text: string, color: string) => {
    state.popups.push({ x, y: 150, text, color, life: 1.2 });
  };

  // -------------------------------------------------------------------------
  // Combo, borboleta e pontuação
  // -------------------------------------------------------------------------
  const fadeButterfly = () => {
    if (state.butterfly && state.butterfly.fade === null) state.butterfly.fade = 0.4;
    state.butterflyRespawnIn = 0;
  };

  /** Erro, vida perdida ou barreira perdida: volta para 1x e recomeça a contagem da borboleta */
  const resetCombo = () => {
    state.streak = 0;
    state.butterflyProgress = 0;
    fadeButterfly();
    // o foguete também some, e a espera de 30 s é cancelada: são precisos mais 12 acertos
    state.rocketProgress = 0;
    state.rocketCooldown = 0;
    if (state.rocket && state.rocket.fade === null) state.rocket.fade = 0.4;
  };

  /** posição fora da tela que não fica sobre um obstáculo da faixa */
  const freePickupX = (lane: LaneIndex) => {
    let x = state.sceneW + 20;
    for (let guard = 0; guard < 8; guard++) {
      const blocking = state.ground.find(
        (o) => (o.lane === lane || o.lane === 'both') && x + 16 > o.x - 10 && x - 16 < o.x + o.w + 10
      );
      if (!blocking) break;
      x = blocking.x + blocking.w + 30;
    }
    return x;
  };

  const spawnButterfly = (chance: 1 | 2) => {
    state.butterfly = { x: freePickupX(0), chance, fade: null };
  };

  /** Foguete (12 acertos) antes da borboleta (6); nunca os dois juntos nem durante especial ou power-up */
  const trySpawnPickups = () => {
    if (state.special || state.power || state.rocket || state.butterfly) return;
    if (state.rocketProgress >= ROCKET_HITS && state.rocketCooldown <= 0) {
      const lane: LaneIndex = Math.random() < 0.5 ? 0 : 1;
      state.rocket = { x: freePickupX(lane), lane, fade: null };
      opts.hooks.toast('🚀 Pegue o foguete!');
    } else if (state.butterflyProgress >= BUTTERFLY_HITS && state.butterflyRespawnIn <= 0) {
      spawnButterfly(1);
      opts.hooks.toast('🦋 Pegue a borboleta no piso tátil!');
    }
  };

  /** Acerto: denúncia correta ou Respeito Confirmado */
  const addHit = () => {
    const before = comboMultiplier(state.streak);
    state.streak += 1;
    state.maxStreak = Math.max(state.maxStreak, state.streak);
    const after = comboMultiplier(state.streak);
    state.maxMult = Math.max(state.maxMult, after);
    if (after > before) {
      opts.hooks.sfx('bonus');
      addPopup(state.playerX, `Combo x${after}!`, '#F4B400');
    }
    if (!state.special) {
      state.butterflyProgress += 1;
      if (!state.power) state.rocketProgress += 1;
    }
  };

  const addScore = (pts: number) => {
    state.score += pts;
    // vida extra a cada EXTRA_LIFE_EVERY pontos (no máximo 3 vidas)
    while (state.score >= state.nextLifeAt) {
      state.nextLifeAt += EXTRA_LIFE_EVERY;
      if (state.lives < MAX_LIVES) {
        state.lives += 1;
        opts.hooks.sfx('bonus');
        addPopup(state.playerX, '+1 vida', '#D92D20');
      }
    }
  };

  const takeDamage = (msg: string) => {
    if (opts.demo || state.invuln > 0) return;
    state.lives -= 1;
    state.invuln = 1.4;
    resetCombo();
    opts.hooks.sfx('hit');
    opts.hooks.toast(msg);
    if (state.lives <= 0 && !over) {
      over = true;
      opts.hooks.gameOver(false);
    }
  };

  const applyPenalty = (x: number, msg: string) => {
    state.score = Math.max(0, state.score - 20);
    state.timeLeft = Math.max(0, state.timeLeft - 3);
    state.wrongCount += 1;
    state.totalReports += 1;
    resetCombo();
    opts.hooks.sfx('error');
    addPopup(x, '-20 pts / -3s', '#D92D20');
    opts.hooks.toast(msg);
    if (state.timeLeft <= 0 && !over) {
      over = true;
      opts.hooks.gameOver(false);
    }
  };

  // -------------------------------------------------------------------------
  // Geração de obstáculos
  // -------------------------------------------------------------------------
  /** O patinete acelera conforme o tempo passa: <1:30 ×1,2; <1:00 ×1,5; <0:30 ×1,7 */
  const riderBoost = () => {
    const t = state.timeLeft;
    if (t < 30) return 1.7;
    if (t < 60) return 1.5;
    if (t < 90) return 1.2;
    return 1;
  };

  const hasBridgeInScene = () =>
    state.ground.some((o) => (o.type === 'bridge_stairs' || o.type === 'bridge_ramp') && o.x < state.sceneW + 400 && o.x + o.w > -60);

  const spawnGround = () => {
    const p = state.pending ?? rollPending();
    state.pending = null;
    let type = p.type;
    let lane = p.lane;
    // revalida as regras de convivência no momento de entrar na tela
    const riderInScene = state.ground.some((o) => o.type === 'rider');
    if (type === 'rider' && (hasBridgeInScene() || riderInScene)) {
      type = 'pothole';
      lane = Math.random() < 0.5 ? 0 : 1;
    }
    // escada/rampa não entra enquanto houver patinete em cena (ele anda sobre o piso tátil)
    if ((type === 'bridge_stairs' || type === 'bridge_ramp') && riderInScene) {
      type = 'pothole';
      lane = Math.random() < 0.5 ? 0 : 1;
    }

    const w = obstacleWidth(type);
    const ob: GroundObstacle = {
      id: state.nextId++,
      type,
      x: state.sceneW + 10,
      w,
      lane,
      fixed: false,
      hit: false,
      hasRamp: type === 'crosswalk' ? Boolean(p.hasRamp) : undefined,
      speed: type === 'rider' ? rand(38, 55) : undefined,
      // Selos de Acessibilidade: pegadas na faixa segura em ~30% dos obstáculos de uma faixa só
      trail: (lane === 0 || lane === 1) && type !== 'rider' && type !== 'person' && Math.random() < 0.3,
      // o 1º obstáculo depois do Modo Especial nasce fora da tela e entra com fade in
      fadeIn: state.special ? OBSTACLE_FADE_IN : undefined
    };
    state.ground.push(ob);
    if (type === 'crosswalk') clearParkedOverCrosswalks();
    const isBig = type === 'bridge_stairs' || type === 'bridge_ramp' || type === 'crosswalk' || type === 'hole_full';
    state.spawnIn = w + rand(isBig ? 150 : 110, isBig ? 230 : 200);
    // já sorteia o próximo: permite o alerta "!" ~1 s antes de ele aparecer
    state.pending = rollPending();
  };

  const rollPending = (): PendingObstacle => {
    const isLowVision = opts.profile === 'baixa_visao';
    const table: Array<[GroundObstacleType, number]> = [
      ['pothole', 20],
      ['hole_full', 9],
      ['tactile', isLowVision ? 18 : 12],
      ['bridge_stairs', 7],
      ['bridge_ramp', 6],
      ['crosswalk', 12],
      ['scooter', 9],
      ['bin', 7],
      ['person', isLowVision ? 12 : 0],
      // patinete no piso tátil: só quando não há escada nem rampa em cena
      // no máximo um patinete por vez
      ['rider', hasBridgeInScene() || state.ground.some((o) => o.type === 'rider') ? 0 : 8]
    ];
    const total = table.reduce((s, [, w]) => s + w, 0);
    let roll = Math.random() * total;
    let type: GroundObstacleType = 'pothole';
    for (const [t, w] of table) {
      roll -= w;
      if (roll <= 0) {
        type = t;
        break;
      }
    }

    // escada/rampa não entra enquanto houver patinete em cena (ele anda sobre o piso tátil)
    if ((type === 'bridge_stairs' || type === 'bridge_ramp') && state.ground.some((o) => o.type === 'rider')) type = 'pothole';

    let lane: LaneIndex | 'both' = 'both';
    if (type === 'pothole' || type === 'scooter' || type === 'bin') lane = Math.random() < 0.5 ? 0 : 1;
    if (type === 'tactile' || type === 'person' || type === 'rider') lane = 0;

    return { type, lane, hasRamp: type === 'crosswalk' ? Math.random() < 0.45 : undefined };
  };

  // -------------------------------------------------------------------------
  // Movimento
  // -------------------------------------------------------------------------
  const currentLane = (): LaneIndex => (state.laneT < 0.5 ? 0 : 1);

  const blocksProfile = (ob: GroundObstacle): boolean => {
    if (ob.fixed) return false;
    if (ob.type === 'hole_full') return true;
    if (ob.type === 'bridge_stairs') return opts.profile === 'cadeira_rodas';
    if (ob.type === 'crosswalk') return !ob.hasRamp && CURB_BLOCKED_PROFILES.includes(opts.profile);
    // piso tátil quebrado trava as rodas da cadeira (só na faixa do piso tátil)
    if (ob.type === 'tactile') return opts.profile === 'cadeira_rodas' && currentLane() === 0;
    return false;
  };

  const blockMessage = (ob: GroundObstacle) => {
    if (ob.type === 'hole_full') return '📷 Denuncie para liberar a passagem!';
    if (ob.type === 'bridge_stairs') return '📷 Denuncie para ganhar a rampa!';
    if (ob.type === 'tactile') return '📷 Piso quebrado: desvie ou denuncie!';
    return '📷 Denuncie para liberar a rampa!';
  };

  const brokenTactileUnderPlayer = () =>
    state.ground.some(
      (o) => o.type === 'tactile' && !o.fixed && o.x + 4 < state.playerX + PLAYER_HALF && o.x + o.w - 4 > state.playerX - PLAYER_HALF
    );

  const bridgeUnderPlayer = () => {
    const px = state.playerX;
    for (const ob of state.ground) {
      if ((ob.type === 'bridge_stairs' || ob.type === 'bridge_ramp') && px >= ob.x && px <= ob.x + ob.w) return ob;
    }
    return null;
  };

  const crosswalkUnderPlayer = () => {
    const px = state.playerX;
    for (const ob of state.ground) {
      if (ob.type !== 'crosswalk') continue;
      const g = crosswalkGeometry(ob);
      if (px >= g.roadX && px <= g.roadX + g.roadW) return ob;
    }
    return null;
  };

  /** Na esquina os pés descem ao nível da rua e sobem de volta na outra calçada (transição suave na borda) */
  const curbDropAt = (px: number) => {
    let drop = 0;
    for (const ob of state.ground) {
      if (ob.type !== 'crosswalk') continue;
      const g = crosswalkGeometry(ob);
      const a = g.roadX, b = g.roadX + g.roadW;
      if (px < a - 8 || px > b + 8) continue;
      if (px < a + 6) drop = Math.max(drop, (px - (a - 8)) / 14);
      else if (px > b - 6) drop = Math.max(drop, (b + 8 - px) / 14);
      else drop = 1;
    }
    const t = Math.max(0, Math.min(1, drop));
    return t * t * (3 - 2 * t); // suaviza início e fim
  };

  const computeMove = (): number => {
    const p = opts.profile;
    let speed = BASE_SPEED;
    if (p === 'protese_perna') speed *= 0.9;
    if (p === 'muleta' || p === 'nanismo') speed *= 0.8;
    if (p === 'baixa_visao' && currentLane() === 1) speed *= 0.85;
    // piso tátil quebrado: todo mundo anda 40% mais devagar em cima dele
    if (currentLane() === 0 && brokenTactileUnderPlayer()) speed *= 0.6;

    state.elevation = 0;
    const bridge = bridgeUnderPlayer();
    if (bridge) {
      const parts = bridgeParts(bridge.type as 'bridge_stairs' | 'bridge_ramp');
      const rel = state.playerX - bridge.x;
      let part: 'up' | 'mid' | 'down' = 'mid';
      if (rel < parts.upW) {
        part = 'up';
        state.elevation = Math.max(0, Math.min(1, rel / parts.upW));
      } else if (rel <= parts.upW + parts.midW) {
        state.elevation = 1;
      } else {
        part = 'down';
        state.elevation = Math.max(0, Math.min(1, 1 - (rel - parts.upW - parts.midW) / parts.downW));
      }

      if (part !== 'mid') {
        if (isRampBridge(bridge)) {
          if (p === 'cadeira_rodas') speed *= part === 'up' ? 0.6 : 1.1;
        } else if (p === 'protese_perna' || p === 'baixa_visao') {
          speed *= 0.6;
        } else if (p === 'muleta' || p === 'nanismo') {
          speed *= 0.8;
        } else {
          speed *= 0.75;
        }
      }
    }

    const cross = crosswalkUnderPlayer();
    if (cross && !cross.hasRamp && !cross.fixed) speed *= 0.7;
    state.curbDrop = curbDropAt(state.playerX);
    // power-up: velocidade cheia e constante, inclusive em rampa e escada (os bloqueios continuam)
    if (state.power && FAST_POWER_PROFILES.includes(p)) return BASE_SPEED;
    return speed;
  };

  // -------------------------------------------------------------------------
  // Denúncia
  // -------------------------------------------------------------------------
  /** Só dá para registrar o que está na linha em que se anda: carros a partir do piso tátil
   *  (linha de cima, junto da rua) e buracos/obstáculos da mesma linha. Itens da calçada inteira valem nas duas. */
  const reachable = (lane: LaneIndex | 'both') => lane === 'both' || lane === currentLane();

  /** skipWrong: ignora alvos que não são denúncia (foco total da deficiência oculta) */
  const findTarget = (skipWrong = false): MulteiRunState['reportTarget'] | 'person' | 'other-lane' | 'bin-off' | null => {
    const px = state.playerX;
    let otherLane = false;
    let binOffTactile = false;
    let best: MulteiRunState['reportTarget'] = null;
    let bestDist = Infinity;
    let nearPerson = false;

    for (const ob of state.ground) {
      const nearEdge = Math.max(ob.x, Math.min(px, ob.x + ob.w));
      const d = nearEdge - px;
      if (d < -REPORT_RANGE_BACK || d > REPORT_RANGE_AHEAD) continue;
      if (ob.type === 'person' || ob.type === 'rider') {
        nearPerson = true;
        continue;
      }
      if (ob.fixed || ob.hit) continue;
      if (ob.type === 'crosswalk' && ob.hasRamp) continue;
      if (skipWrong && ob.type === 'bridge_ramp') continue;
      // lixeira só é denúncia quando está em cima do piso tátil; na faixa do meio-fio, só contornar
      if (ob.type === 'bin' && ob.lane !== 0) {
        binOffTactile = true;
        continue;
      }
      if (!reachable(ob.lane)) {
        otherLane = true;
        continue;
      }
      // o que está à frente do personagem vem primeiro (borda mais próxima); o que ficou para trás por último
      const dist = d >= 0 ? d : 1000 - d;
      if (dist < bestDist) {
        bestDist = dist;
        best = { kind: 'ground', id: ob.id };
      }
    }

    // Barreira na calçada tem prioridade sobre carro na vaga: evita denunciar sem querer um carro
    // com credencial quando a intenção era registrar o buraco/obstáculo logo à frente
    if (best) return best;

    for (const slot of state.parked) {
      if (!slot.pcd || slot.car === null || slot.reported) continue;
      if (skipWrong && slot.credential) continue;
      const center = slot.x + slot.w / 2;
      const d = center - px;
      if (d < -REPORT_RANGE_BACK - 30 || d > REPORT_RANGE_AHEAD) continue;
      if (currentLane() !== 0) {
        otherLane = true;
        continue;
      }
      const dist = Math.abs(d) + 10;
      if (dist < bestDist) {
        bestDist = dist;
        best = { kind: 'parked', id: slot.id };
      }
    }

    if (best) return best;
    if (otherLane) return 'other-lane';
    if (binOffTactile) return 'bin-off';
    return nearPerson ? 'person' : null;
  };

  const targetCenter = (target: NonNullable<MulteiRunState['reportTarget']>) => {
    if (target.kind === 'ground') {
      const ob = state.ground.find((o) => o.id === target.id);
      return ob ? { x: ob.x + ob.w / 2, y: ob.type.startsWith('bridge') ? 200 : 222 } : null;
    }
    const slot = state.parked.find((s) => s.id === target.id);
    return slot ? { x: slot.x + slot.w / 2, y: 178 } : null;
  };

  /** Foto Perfeita: o personagem está sobre a câmera do chão desta barreira */
  const isPerfectShot = (ob: GroundObstacle) =>
    isDenunciavel(ob) &&
    !ob.hit &&
    Math.abs(sweetSpotX(ob) - state.playerX) <= PERFECT_TOLERANCE * (state.power && opts.profile === 'braco_com' ? 2 : 1);

  /** Pontos da denúncia correta: (base + Foto Perfeita) × multiplicador; o acerto entra antes, então o
   *  3º acerto seguido já vale 2x */
  const rewardReport = (x: number, base: number, perfect: boolean, label: string, color: string) => {
    state.correctReports += 1;
    state.totalReports += 1;
    addHit();
    const mult = comboMultiplier(state.streak);
    const pts = (base + (perfect ? PERFECT_BONUS : 0)) * mult;
    addScore(pts);
    addPopup(x, `+${pts}${mult > 1 ? ` x${mult}` : ''} • ${label}`, color);
    if (perfect) {
      if (!opts.reducedMotion) state.flash = 0.45;
      state.popups.push({ x, y: 134, text: '📸 Foto perfeita!', color: '#F4B400', life: 1.2 });
    }
    return pts;
  };

  const completeReport = (target: NonNullable<MulteiRunState['reportTarget']>, perfect = false) => {
    const center = targetCenter(target);
    if (!center) return;
    // no power-up ninguém para: sem pose parada, e o feixe sai do equipamento
    const [ox, oy] = state.power ? (POWER_BEAM[opts.profile] ?? [10, 196]) : [10, 196];
    state.reportPose = state.power ? 0 : REPORT_STOP_SECONDS;
    if (state.power && opts.profile === 'braco_com') state.palm = 0.28;
    if (!opts.reducedMotion) {
      state.beams.push({ fromX: state.playerX + ox, fromY: oy + (state.power ? state.laneT * 22 : 0), toX: center.x, toY: center.y, life: 0.28 });
      state.flash = 0.25;
    }

    if (target.kind === 'parked') {
      const slot = state.parked.find((s) => s.id === target.id);
      if (!slot) return;
      slot.reported = true;
      if (slot.credential) {
        applyPenalty(center.x, '❌ Esse carro tem credencial!');
      } else {
        state.trafCount += 1;
        opts.hooks.sfx('reportTraf');
        const pts = rewardReport(center.x, 15, false, 'Vaga PcD', '#86007D');
        opts.hooks.toast(`+${pts} pts! Carro sem credencial na vaga PcD registrado.`);
        // IA do Multei: só na 1ª denúncia de carro da partida, pausa jogo e relógio
        if (!state.polaroidShown && slot.car !== null) {
          state.polaroidShown = true;
          state.polaroid = { model: slot.car, t: POLAROID_SECONDS + POLAROID_FADE };
        }
      }
      return;
    }

    const ob = state.ground.find((o) => o.id === target.id);
    if (!ob) return;

    if (ob.type === 'bridge_ramp') {
      ob.hit = true;
      applyPenalty(center.x, '❌ Essa passarela já tem rampa!');
      return;
    }

    const rewards: Record<string, [number, string]> = {
      pothole: [25, 'Tábua sobre o buraco'],
      hole_full: [35, 'Passagem sinalizada'],
      tactile: [30, 'Piso tátil novo'],
      bridge_stairs: [30, 'Rampa instalada'],
      crosswalk: [30, 'Rebaixamento azul'],
      scooter: [15, 'Patinete retirado'],
      bin: [15, 'Lixeira retirada']
    };
    const reward = rewards[ob.type];
    if (!reward) return;
    ob.fixed = true;
    ob.fixAnim = opts.reducedMotion ? 0 : 0.45;
    state.mobCount += 1;
    opts.hooks.sfx('reportMob');
    if (ob.type === 'pothole' || ob.type === 'hole_full') {
      setTimeout(() => opts.hooks.sfx('wood'), 110);
    }
    const pts = rewardReport(center.x, reward[0], perfect, reward[1], '#0F766E');
    opts.hooks.toast(`+${pts} pts! ${reward[1]}.`);
  };

  let pendingPerfect = false;

  const report = () => {
    if (state.powerIntro) {
      skipPowerIntro();
      return;
    }
    if (opts.demo || over || state.polaroid) return;
    if (state.reportPending > 0) return;
    if (state.special) {
      opts.hooks.sfx('click');
      opts.hooks.toast('✨ Calçada perfeita: colete os itens!');
      return;
    }
    const target = findTarget(Boolean(state.power) && opts.profile === 'deficiencia_oculta');
    if (!target) {
      opts.hooks.sfx('click');
      opts.hooks.toast('🔍 Nada para denunciar aqui.');
      return;
    }
    if (target === 'person') {
      opts.hooks.sfx('click');
      opts.hooks.toast('🚶 Pessoa não é denúncia: contorne!');
      return;
    }
    if (target === 'bin-off') {
      opts.hooks.sfx('click');
      opts.hooks.toast('🗑️ Fora do piso tátil: só contorne.');
      return;
    }
    if (target === 'other-lane') {
      opts.hooks.sfx('click');
      opts.hooks.toast('↕️ Mude de faixa para denunciar.');
      return;
    }
    // a Foto Perfeita vale pelo momento do toque (mesmo para quem leva mais tempo para registrar)
    let perfect = false;
    if (target.kind === 'ground') {
      const ob = state.ground.find((o) => o.id === target.id);
      perfect = Boolean(ob && isPerfectShot(ob));
    }
    if (!state.power && SLOW_REPORT_PROFILES.includes(opts.profile)) {
      state.reportPending = SLOW_REPORT_SECONDS;
      state.reportTarget = target;
      pendingPerfect = perfect;
      opts.hooks.sfx('click');
      opts.hooks.toast('Registrando no Multei...');
      return;
    }
    completeReport(target, perfect);
  };

  /** Buraco que ocupa a calçada inteira, já denunciado: a passagem é pela tábua, na linha de baixo */
  const holePassage = () =>
    state.ground.find(
      (o) => o.type === 'hole_full' && o.fixed && o.x - 26 < state.playerX + PLAYER_HALF && o.x + o.w + 4 > state.playerX - PLAYER_HALF
    );

  const setLane = (lane: LaneIndex) => {
    if (opts.demo || over || state.polaroid || state.powerIntro) return;
    if (state.lane === lane) return;
    if (lane === 0 && holePassage()) {
      opts.hooks.toast('🪵 Siga pela tábua embaixo.');
      return;
    }
    state.lane = lane;
    opts.hooks.sfx('lane');
  };

  // -------------------------------------------------------------------------
  // Modo Especial
  // -------------------------------------------------------------------------
  /** Remove os obstáculos à frente (o que está sob o personagem fica, para não teleportar);
   *  eles somem em fade out sem interagir mais */
  const clearObstaclesAhead = () => {
    const front = state.playerX + PLAYER_HALF + 4;
    const keep: GroundObstacle[] = [];
    for (const o of state.ground) {
      if (o.x <= front) keep.push(o);
      else if (o.x < state.sceneW + 20) state.ghosts.push({ ...o, fadeOut: OBSTACLE_FADE_OUT });
    }
    state.ground = keep;
    state.pending = null;
    state.spawnIn = Number.POSITIVE_INFINITY;
    for (const slot of state.parked) {
      if (slot.x + slot.w > state.playerX - 60) {
        slot.pcd = false;
        slot.credential = false;
      }
    }
  };

  const startSpecial = () => {
    state.butterfly = null;
    state.butterflyRespawnIn = 0;
    state.special = { t: SPECIAL_SECONDS, elapsed: 0, spawnIn: 40, heartSpawned: Math.random() > 0.7 };
    clearObstaclesAhead();
    // os primeiros itens já aparecem dentro da tela, logo à frente do personagem
    const firstLane: LaneIndex = currentLane() === 0 ? 1 : 0;
    [80, 140, 200].forEach((off, i) => {
      const x = state.playerX + off;
      if (x > state.sceneW - 10) return;
      state.collectibles.push({
        x,
        lane: (i % 2 === 0 ? firstLane : firstLane === 0 ? 1 : 0) as LaneIndex,
        kind: (Math.floor(Math.random() * 3) as 0 | 1 | 2),
        collected: false,
        fade: null
      });
    });
    opts.hooks.sfx('bonus');
    opts.hooks.special?.(true);
    opts.hooks.toast('✨ Modo Especial! Colete os itens.');
    addPopup(state.playerX, 'Calçada perfeita!', '#86007D');
  };

  const endSpecial = () => {
    state.special = null;
    state.butterflyProgress = 0;
    for (const c of state.collectibles) if (!c.collected && c.fade === null) c.fade = 0.4;
    if (!Number.isFinite(state.spawnIn)) state.spawnIn = 40;
    opts.hooks.special?.(false);
  };

  // -------------------------------------------------------------------------
  // Power-up do personagem
  // -------------------------------------------------------------------------
  const burst = (count: number, power: number) => {
    if (opts.reducedMotion) return;
    const colors = ['#F4B400', '#FFDE6E', '#86007D', '#B846B0', '#FFFFFF'];
    const y = 200 + state.laneT * 22;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(0.4, 1) * power;
      const max = rand(0.35, 0.8);
      state.sparks.push({
        x: state.playerX,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 25,
        life: max,
        max,
        color: colors[i % colors.length]!,
        size: Math.random() < 0.35 ? 3 : 2
      });
    }
  };

  const startPower = () => {
    state.rocket = null;
    state.rocketProgress = 0;
    state.rocketCooldown = 0;
    state.reportPose = 0;
    state.power = { t: POWER_SECONDS, elapsed: 0, reduced: opts.reducedMotion };
    opts.hooks.sfx('powerup');
    opts.hooks.power?.(true);
    opts.hooks.toast(`🚀 ${POWER_NAMES[opts.profile]}`);
  };

  /** 1º foguete da partida: a polaroide explica o power-up e só depois ele começa */
  const collectRocket = () => {
    if (state.powerIntroShown) {
      startPower();
      return;
    }
    state.powerIntroShown = true;
    state.rocket = null;
    state.powerIntro = { t: POWER_INTRO_SECONDS };
    opts.hooks.sfx('reportTraf');
  };

  /** Pula a polaroide (ignora o toque que já vinha no ritmo do jogo) */
  const skipPowerIntro = () => {
    if (!state.powerIntro || POWER_INTRO_SECONDS - state.powerIntro.t < POWER_INTRO_MIN) return;
    state.powerIntro = null;
    startPower();
  };

  const endPower = () => {
    state.power = null;
    state.palm = 0;
    burst(14, 60);
    opts.hooks.sfx('powerdown');
    opts.hooks.power?.(false);
  };

  /** Registro automático no ponto ideal: só alvos corretos, vários de uma vez */
  const autoCapture = () => {
    const anyLane = opts.profile === 'nanismo';
    const targets: Array<[NonNullable<MulteiRunState['reportTarget']>, boolean]> = [];
    for (const ob of state.ground) {
      if (!isDenunciavel(ob) || ob.hit || ob.missed) continue;
      if (!anyLane && !reachable(ob.lane)) continue;
      const perfect = isPerfectShot(ob);
      // barreira que já está travando a passagem é liberada na hora
      const gap = contactX(ob) - (state.playerX + PLAYER_HALF);
      const blocking = gap <= 0 && gap > -6 && blocksProfile(ob);
      if (perfect || blocking) targets.push([{ kind: 'ground', id: ob.id }, perfect]);
    }
    for (const slot of state.parked) {
      if (!slot.pcd || slot.car === null || slot.reported || slot.credential) continue;
      if (!anyLane && currentLane() !== 0) continue;
      if (Math.abs(slot.x + slot.w / 2 - state.playerX) <= PERFECT_TOLERANCE) targets.push([{ kind: 'parked', id: slot.id }, false]);
    }
    for (const [target, perfect] of targets) completeReport(target, perfect);
  };

  const collectItem = (kind: CollectibleKind) => {
    if (kind === 'heart') {
      opts.hooks.sfx('bonus');
      if (state.lives < MAX_LIVES) {
        state.lives += 1;
        addPopup(state.playerX, '+1 vida', '#D92D20');
      } else {
        addScore(20);
        addPopup(state.playerX, '+20', '#D92D20');
      }
      return;
    }
    // vale como uma denúncia, com 2x extra sobre o combo (3x → 6x)
    const pts = SPECIAL_ITEM_BASE * comboMultiplier(state.streak) * SPECIAL_ITEM_BONUS_MULT;
    addScore(pts);
    opts.hooks.sfx('reportMob');
    const extraTime = state.timeLeft < SPECIAL_ITEM_TIME_BELOW;
    if (extraTime) state.timeLeft += SPECIAL_ITEM_TIME;
    addPopup(state.playerX, extraTime ? `+${pts} • +${SPECIAL_ITEM_TIME}s` : `+${pts}`, extraTime ? '#16A34A' : '#86007D');
  };

  // -------------------------------------------------------------------------
  // Atualização por quadro
  // -------------------------------------------------------------------------
  const update = (dt: number) => {
    if (over) return;
    const s = state;
    s.animT += dt;

    // Polaroide da IA do Multei: jogo e relógio parados
    if (s.polaroid) {
      s.polaroid.t -= dt;
      if (s.polaroid.t <= 0) s.polaroid = null;
      return;
    }

    if (s.powerIntro) {
      s.powerIntro.t -= dt;
      if (s.powerIntro.t <= 0) {
        s.powerIntro = null;
        startPower();
      }
      return;
    }

    if (!opts.demo) {
      s.timeLeft -= dt * (s.special ? SPECIAL_CLOCK_RATE : s.power ? POWER_CLOCK_RATE : 1);
      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        over = true;
        opts.hooks.gameOver(true);
        return;
      }
    }

    if (s.special) {
      s.special.t -= dt;
      s.special.elapsed += dt;
      // ~1,5 s antes do fim o próximo obstáculo já é preparado fora da tela
      if (s.special.t <= 1.5 && !Number.isFinite(s.spawnIn)) s.spawnIn = 0;
      if (s.special.t <= 0) endSpecial();
    }

    if (s.power) {
      const before = s.power.elapsed;
      s.power.t -= dt;
      s.power.elapsed += dt;
      // fim da antecipação: o equipamento surge com faíscas e clarão
      if (before < POWER_ANTICIPATION && s.power.elapsed >= POWER_ANTICIPATION) {
        burst(28, 120);
        if (!opts.reducedMotion) s.flash = 0.6;
      }
      if (s.power.t <= 0) endPower();
    }
    s.palm = Math.max(0, s.palm - dt);
    for (let i = s.sparks.length - 1; i >= 0; i--) {
      const p = s.sparks[i]!;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      p.vx *= 1 - 1.6 * dt;
      if (p.life <= 0) s.sparks.splice(i, 1);
    }

    s.invuln = Math.max(0, s.invuln - dt);
    // buraco denunciado: força a ida para a linha de baixo, onde está a tábua
    if (!opts.demo && s.lane !== 1 && holePassage()) {
      s.lane = 1;
      opts.hooks.sfx('lane');
    }
    s.reportPose = Math.max(0, s.reportPose - dt);
    s.flash = Math.max(0, s.flash - dt);
    const laneTarget = s.lane;
    if (s.laneT !== laneTarget) {
      // aproximação exponencial: troca de faixa suave, sem tranco no início nem no fim
      s.laneT += (laneTarget - s.laneT) * (1 - Math.exp(-dt * 13));
      if (Math.abs(laneTarget - s.laneT) < 0.01) s.laneT = laneTarget;
    }

    if (s.reportPending > 0) {
      s.reportPending -= dt;
      if (s.reportPending <= 0) {
        s.reportPending = 0;
        const target = s.reportTarget;
        s.reportTarget = null;
        if (target) completeReport(target, pendingPerfect);
        pendingPerfect = false;
      }
    }

    // Bloqueio: obstáculo à frente que impede este perfil de seguir
    let move = computeMove();
    s.blocked = false;
    if (!opts.demo) {
      for (const ob of s.ground) {
        const gap = contactX(ob) - (s.playerX + PLAYER_HALF);
        if (gap <= 0 && gap > -6 && blocksProfile(ob)) {
          s.blocked = true;
          move = 0;
          if (!ob.warned) {
            ob.warned = true;
            opts.hooks.sfx('error');
            opts.hooks.toast(blockMessage(ob));
          }
          break;
        }
      }
    }
    // parar para registrar: a cena congela enquanto a pessoa fotografa (o tempo continua correndo)
    if (!opts.demo && !s.power && (s.reportPose > 0 || s.reportPending > 0)) move = 0;
    if (opts.demo) move = BASE_SPEED * 0.55;

    const dx = move * dt;
    s.moving = dx > 0;
    s.scroll += dx;
    s.distance += dx / 12;
    if (s.moving) {
      s.walkTime += dt * (move / BASE_SPEED);
      s.walkDist += dx;
      stepAccum += dt;
      if (stepAccum >= 0.38 && opts.profile !== 'cadeira_rodas' && !opts.demo) {
        stepAccum = 0;
        opts.hooks.sfx('step');
      }
    }

    // Calçada e obstáculos (sem novos obstáculos no Modo Especial)
    if (!opts.demo) {
      s.spawnIn -= dx;
      if (s.spawnIn <= 0) spawnGround();
      // alerta "!" ~1 s antes de uma barreira grande entrar na tela
      const p = s.pending;
      const incoming = s.ground.some((o) => o.x > s.sceneW - 30 && isAlertWorthy(o, opts.profile));
      s.alertOn = incoming || Boolean(p && isAlertWorthy(p, opts.profile) && s.spawnIn <= BASE_SPEED * 1.1);
    }

    const lane = currentLane();
    for (let i = s.ghosts.length - 1; i >= 0; i--) {
      const g = s.ghosts[i]!;
      g.x -= dx;
      g.fadeOut = (g.fadeOut ?? 0) - dt;
      if (g.fadeOut <= 0) s.ghosts.splice(i, 1);
    }
    for (let i = s.ground.length - 1; i >= 0; i--) {
      const ob = s.ground[i]!;
      if (ob.fadeIn && ob.fadeIn > 0) ob.fadeIn = Math.max(0, ob.fadeIn - dt);
      ob.x -= dx + (ob.type === 'rider' && !opts.demo ? (ob.speed ?? 45) * riderBoost() * dt : 0);
      if (ob.fixAnim && ob.fixAnim > 0) ob.fixAnim = Math.max(0, ob.fixAnim - dt);

      const overlaps = ob.x + 4 < s.playerX + PLAYER_HALF && ob.x + ob.w - 4 > s.playerX - PLAYER_HALF;
      if (overlaps && !ob.hit && !ob.fixed && ob.lane !== 'both' && ob.lane === lane) {
        if (ob.type === 'pothole') {
          ob.hit = true;
          takeDamage('💥 Buraco! Troque de faixa ou denuncie.');
        } else if (ob.type === 'scooter' || ob.type === 'bin') {
          ob.hit = true;
          takeDamage(ob.type === 'scooter' ? '💥 Patinete no caminho!' : '💥 Lixeira no caminho!');
        } else if (ob.type === 'person') {
          ob.hit = true;
          takeDamage('💥 Pessoa no piso tátil! Contorne.');
        } else if (ob.type === 'rider') {
          ob.hit = true;
          takeDamage('💥 Patinete no piso tátil! Desvie.');
        } else if (ob.type === 'tactile' && opts.profile === 'baixa_visao') {
          ob.hit = true;
          takeDamage('💥 Piso quebrado: perdeu a guia!');
        } else if (ob.type === 'tactile' && opts.profile === 'muleta' && !s.power) {
          ob.hit = true;
          takeDamage('💥 A muleta escorregou no piso!');
        }
      }

      // Barreira perdida: passou do alcance de denúncia sem registro (qualquer faixa)
      if (!opts.demo && !ob.missed && ob.x + ob.w < s.playerX - REPORT_RANGE_BACK && isDenunciavel(ob)) {
        ob.missed = true;
        // no power-up, quem registra manualmente anda sem parar: barreira perdida não zera o combo
        const forgiven = Boolean(s.special) || (Boolean(s.power) && !AUTO_POWER_PROFILES.includes(opts.profile));
        if (!forgiven) resetCombo();
        if (!forgiven && !ob.hit) {
          opts.hooks.toast('⚠ Barreira perdida!');
          addPopup(s.playerX, 'Combo x1', '#D92D20');
        }
      }

      if (ob.x + ob.w < -60) s.ground.splice(i, 1);
    }

    // Vagas ao fundo (paralaxe da rua)
    const streetDx = dx * STREET_PARALLAX;
    s.parkedSpawnIn -= streetDx;
    for (let i = s.parked.length - 1; i >= 0; i--) {
      const slot = s.parked[i]!;
      slot.x -= streetDx;
      // fora do alcance de denúncia: Respeito Confirmado (com credencial) ou infração perdida
      if (!opts.demo && !slot.judged && slot.x + slot.w / 2 < s.playerX - REPORT_RANGE_BACK - 34) {
        slot.judged = true;
        if (!s.special && slot.pcd && slot.car !== null && !slot.reported) {
          if (slot.credential) {
            addHit();
            addPopup(slot.x + slot.w / 2 + 20, 'Respeito ✓', '#0F766E');
          } else if (!s.power || AUTO_POWER_PROFILES.includes(opts.profile)) {
            resetCombo();
            opts.hooks.toast('⚠ Infração perdida!');
            addPopup(s.playerX, 'Combo x1', '#D92D20');
          }
        }
      }
      if (slot.x + slot.w < -40) s.parked.splice(i, 1);
    }
    if (s.parkedSpawnIn <= 0) {
      const lastX = s.parked.length ? Math.max(...s.parked.map((p) => p.x)) : s.sceneW;
      s.parked.push(newParkedSlot(Math.max(lastX + PARKED_SLOT_W, s.sceneW)));
      s.parkedSpawnIn = PARKED_SLOT_W;
      clearParkedOverCrosswalks();
    }

    // Trânsito ao fundo
    s.trafficIn -= dt;
    if (s.trafficIn <= 0) {
      s.traffic.push({ x: -130, model: Math.floor(Math.random() * 3), speed: rand(150, 200), dist: 0 });
      s.trafficIn = rand(2.2, 4);
    }
    for (let i = s.traffic.length - 1; i >= 0; i--) {
      const car = s.traffic[i]!;
      car.x += (car.speed - move * STREET_PARALLAX) * dt;
      car.dist += car.speed * dt;
      if (car.x > s.sceneW + 40) s.traffic.splice(i, 1);
    }

    if (!opts.demo && s.power && AUTO_POWER_PROFILES.includes(opts.profile)) autoCapture();

    // Foguete: libera o power-up do personagem
    if (s.rocketCooldown > 0) s.rocketCooldown = Math.max(0, s.rocketCooldown - dt);
    if (!opts.demo) trySpawnPickups();
    const rk = s.rocket;
    if (rk) {
      rk.x -= dx;
      if (rk.fade !== null) {
        rk.fade -= dt;
        if (rk.fade <= 0) s.rocket = null;
      } else if (lane === rk.lane && Math.abs(rk.x - s.playerX) < 16) {
        collectRocket();
      } else if (rk.x < s.playerX - 30) {
        rk.fade = 0.4;
        s.rocketCooldown = ROCKET_COOLDOWN;
      }
    }

    // Borboleta: coletável no piso tátil
    if (s.butterflyRespawnIn > 0 && !s.power && !s.rocket) {
      s.butterflyRespawnIn -= dt;
      if (s.butterflyRespawnIn <= 0 && !s.butterfly && !s.special) spawnButterfly(2);
    }
    const bf = s.butterfly;
    if (bf) {
      bf.x -= dx;
      if (bf.fade !== null) {
        bf.fade -= dt;
        if (bf.fade <= 0) s.butterfly = null;
      } else if (lane === 0 && Math.abs(bf.x - s.playerX) < 16) {
        startSpecial();
      } else if (bf.x < s.playerX - 30) {
        // passou sem ser pega: 1 nova chance mais à frente; depois, só com mais 6 acertos
        bf.fade = 0.4;
        if (bf.chance === 1) {
          s.butterflyRespawnIn = 2.2;
          opts.hooks.toast('🦋 A borboleta volta já!');
        } else {
          s.butterflyProgress = 0;
        }
      }
    }

    // Colecionáveis do Modo Especial
    const sp = s.special;
    if (sp && sp.t > 1.5) {
      sp.spawnIn -= dx;
      if (sp.spawnIn <= 0) {
        const heart = !sp.heartSpawned && sp.elapsed > 2.5;
        if (heart) sp.heartSpawned = true;
        s.collectibles.push({
          x: s.sceneW + 10,
          lane: Math.random() < 0.5 ? 0 : 1,
          kind: heart ? 'heart' : (Math.floor(Math.random() * 3) as 0 | 1 | 2),
          collected: false,
          fade: null
        });
        sp.spawnIn = rand(58, 78);
      }
    }
    for (let i = s.collectibles.length - 1; i >= 0; i--) {
      const c = s.collectibles[i]!;
      c.x -= dx;
      if (c.fade !== null) {
        c.fade -= dt;
        if (c.fade <= 0) s.collectibles.splice(i, 1);
        continue;
      }
      if (!c.collected && c.lane === lane && Math.abs(c.x - s.playerX) < 14) {
        c.collected = true;
        collectItem(c.kind);
      }
      if (c.collected || c.x < -30) s.collectibles.splice(i, 1);
    }

    // Relógio bônus no último minuto
    if (!opts.demo && s.timeLeft < 60) {
      s.bonusIn -= dt;
      if (s.bonusIn <= 0) {
        s.bonuses.push({ x: s.sceneW + 10, lane: Math.random() < 0.5 ? 0 : 1, collected: false });
        s.bonusIn = rand(7, 10);
      }
    }
    for (let i = s.bonuses.length - 1; i >= 0; i--) {
      const b = s.bonuses[i]!;
      b.x -= dx;
      if (!b.collected && b.lane === lane && Math.abs(b.x - s.playerX) < 14 && s.elevation === 0) {
        b.collected = true;
        s.timeLeft = Math.min(ROUND_SECONDS, s.timeLeft + 5);
        opts.hooks.sfx('bonus');
        addPopup(s.playerX, '+5s!', '#16A34A');
        opts.hooks.toast('+5s! Bônus de tempo.');
      }
      if (b.collected || b.x < -30) s.bonuses.splice(i, 1);
    }

    for (let i = s.popups.length - 1; i >= 0; i--) {
      const p = s.popups[i]!;
      p.y -= 22 * dt;
      p.life -= dt;
      if (p.life <= 0) s.popups.splice(i, 1);
    }
    for (let i = s.beams.length - 1; i >= 0; i--) {
      const b = s.beams[i]!;
      b.life -= dt;
      if (b.life <= 0) s.beams.splice(i, 1);
    }
  };

  return {
    get state() {
      return state;
    },
    get over() {
      return over;
    },
    reset,
    setSceneW,
    setOptions,
    setLane,
    report,
    skipPowerIntro,
    update
  };
}

export type MulteiRunEngine = ReturnType<typeof createRunEngine>;
