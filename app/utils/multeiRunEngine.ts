/**
 * Motor do Multei Run HD: duas faixas na calçada (piso tátil e meio-fio), obstáculos que bloqueiam
 * até a denúncia, esquinas com faixa de pedestres, passarelas com escada ou rampa e vagas PcD ao fundo.
 * Sem dependência de DOM: o componente recebe eventos pelos hooks.
 */
import type { MulteiRunSfxName } from './multeiRunAudio';
import { getFrame } from './multeiRunAssets';
import {
  BASE_SPEED,
  REPORT_STOP_SECONDS,
  CURB_BLOCKED_PROFILES,
  ROUND_SECONDS,
  SLOW_REPORT_PROFILES,
  STREET_PARALLAX,
  type GroundObstacle,
  type GroundObstacleType,
  type LaneIndex,
  type MulteiRunProfileId,
  type MulteiRunState,
  type ParkedSlot
} from './multeiRunConfig';

export interface EngineHooks {
  sfx: (name: MulteiRunSfxName) => void;
  toast: (msg: string) => void;
  gameOver: (victory: boolean) => void;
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
    const pcd = Math.random() < 0.36;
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

  const takeDamage = (msg: string) => {
    if (opts.demo || state.invuln > 0) return;
    state.lives -= 1;
    state.invuln = 1.4;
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

    const w = obstacleWidth(type);
    const ob: GroundObstacle = {
      id: state.nextId++,
      type,
      x: state.sceneW + 10,
      w,
      lane,
      fixed: false,
      hit: false,
      hasRamp: type === 'crosswalk' ? Math.random() < 0.45 : undefined,
      speed: type === 'rider' ? rand(38, 55) : undefined
    };
    state.ground.push(ob);
    if (type === 'crosswalk') clearParkedOverCrosswalks();
    const isBig = type === 'bridge_stairs' || type === 'bridge_ramp' || type === 'crosswalk' || type === 'hole_full';
    state.spawnIn = w + rand(isBig ? 150 : 110, isBig ? 230 : 200);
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
    if (ob.type === 'hole_full') return 'Buraco em toda a calçada! Denuncie no Multei para liberar a passagem.';
    if (ob.type === 'bridge_stairs') return 'Passarela só com escada. Denuncie no Multei para ganhar uma rampa.';
    if (ob.type === 'tactile') return 'Piso tátil quebrado trava as rodas! Desvie pelo meio-fio ou denuncie no Multei.';
    return 'Esquina sem rebaixamento no meio-fio. Denuncie no Multei para liberar a travessia.';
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

  /** Ponto onde o personagem encosta no obstáculo (na esquina é a borda do meio-fio) */
  const contactX = (ob: GroundObstacle) => (ob.type === 'crosswalk' ? crosswalkGeometry(ob).roadX - 8 : ob.x);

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
    return speed;
  };

  // -------------------------------------------------------------------------
  // Denúncia
  // -------------------------------------------------------------------------
  /** Só dá para registrar o que está na linha em que se anda: carros a partir do piso tátil
   *  (linha de cima, junto da rua) e buracos/obstáculos da mesma linha. Itens da calçada inteira valem nas duas. */
  const reachable = (lane: LaneIndex | 'both') => lane === 'both' || lane === currentLane();

  const findTarget = (): MulteiRunState['reportTarget'] | 'person' | 'other-lane' | 'bin-off' | null => {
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

  const completeReport = (target: NonNullable<MulteiRunState['reportTarget']>) => {
    const center = targetCenter(target);
    if (!center) return;
    state.reportPose = REPORT_STOP_SECONDS;
    if (!opts.reducedMotion) {
      state.beams.push({ fromX: state.playerX + 10, fromY: 196, toX: center.x, toY: center.y, life: 0.28 });
      state.flash = 0.25;
    }

    if (target.kind === 'parked') {
      const slot = state.parked.find((s) => s.id === target.id);
      if (!slot) return;
      slot.reported = true;
      if (slot.credential) {
        applyPenalty(center.x, '-20 pts / -3s! Esse carro TEM credencial no para-brisa.');
      } else {
        state.score += 15;
        state.trafCount += 1;
        opts.hooks.sfx('reportTraf');
        addPopup(center.x, '+15 • Vaga PcD', '#86007D');
        opts.hooks.toast('+15 pts! Carro sem credencial na vaga PcD registrado.');
      }
      return;
    }

    const ob = state.ground.find((o) => o.id === target.id);
    if (!ob) return;

    if (ob.type === 'bridge_ramp') {
      ob.hit = true;
      applyPenalty(center.x, '-20 pts / -3s! Essa passarela já tem rampa acessível.');
      return;
    }

    const rewards: Record<string, [number, string, string]> = {
      pothole: [25, 'Tábua sobre o buraco', '+25 pts! Buraco coberto com tábua.'],
      hole_full: [35, 'Passagem sinalizada', '+35 pts! Buraco sinalizado e passagem liberada.'],
      tactile: [30, 'Piso tátil novo', '+30 pts! Piso tátil reparado.'],
      bridge_stairs: [30, 'Rampa instalada', '+30 pts! A passarela ganhou rampa com corrimão.'],
      crosswalk: [30, 'Rebaixamento azul', '+30 pts! Esquina com rebaixamento acessível.'],
      scooter: [15, 'Patinete retirado', '+15 pts! Patinete retirado da calçada.'],
      bin: [15, 'Lixeira fora do piso tátil', '+15 pts! Lixeira tirada de cima do piso tátil.']
    };
    const reward = rewards[ob.type];
    if (!reward) return;
    ob.fixed = true;
    ob.fixAnim = opts.reducedMotion ? 0 : 0.45;
    state.score += reward[0];
    state.mobCount += 1;
    opts.hooks.sfx('reportMob');
    if (ob.type === 'pothole' || ob.type === 'hole_full') {
      setTimeout(() => opts.hooks.sfx('wood'), 110);
    }
    addPopup(center.x, `+${reward[0]} • ${reward[1]}`, '#0F766E');
    opts.hooks.toast(reward[2]);
  };

  const report = () => {
    if (opts.demo || over) return;
    if (state.reportPending > 0) return;
    const target = findTarget();
    if (!target) {
      opts.hooks.sfx('click');
      opts.hooks.toast('Nenhuma barreira por perto para registrar.');
      return;
    }
    if (target === 'person') {
      opts.hooks.sfx('click');
      opts.hooks.toast('Pessoa no piso tátil não é denúncia. Contorne pelo meio-fio.');
      return;
    }
    if (target === 'bin-off') {
      opts.hooks.sfx('click');
      opts.hooks.toast('Lixeira fora do piso tátil não é denúncia: contorne pela outra faixa.');
      return;
    }
    if (target === 'other-lane') {
      opts.hooks.sfx('click');
      opts.hooks.toast('Fora do seu alcance: vá para a linha da barreira (carros só pelo piso tátil).');
      return;
    }
    if (SLOW_REPORT_PROFILES.includes(opts.profile)) {
      state.reportPending = 0.5;
      state.reportTarget = target;
      opts.hooks.sfx('click');
      opts.hooks.toast('Registrando no Multei...');
      return;
    }
    completeReport(target);
  };

  /** Buraco que ocupa a calçada inteira, já denunciado: a passagem é pela tábua, na linha de baixo */
  const holePassage = () =>
    state.ground.find(
      (o) => o.type === 'hole_full' && o.fixed && o.x - 26 < state.playerX + PLAYER_HALF && o.x + o.w + 4 > state.playerX - PLAYER_HALF
    );

  const setLane = (lane: LaneIndex) => {
    if (opts.demo || over) return;
    if (state.lane === lane) return;
    if (lane === 0 && holePassage()) {
      opts.hooks.toast('Passagem sinalizada: siga pela tábua na linha de baixo.');
      return;
    }
    state.lane = lane;
    opts.hooks.sfx('lane');
  };

  // -------------------------------------------------------------------------
  // Atualização por quadro
  // -------------------------------------------------------------------------
  const update = (dt: number) => {
    if (over) return;
    const s = state;

    if (!opts.demo) {
      s.timeLeft -= dt;
      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        over = true;
        opts.hooks.gameOver(true);
        return;
      }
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
        if (target) completeReport(target);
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
    if (!opts.demo && (s.reportPose > 0 || s.reportPending > 0)) move = 0;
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

    // Calçada e obstáculos
    if (!opts.demo) {
      s.spawnIn -= dx;
      if (s.spawnIn <= 0) spawnGround();
    }

    const lane = currentLane();
    for (let i = s.ground.length - 1; i >= 0; i--) {
      const ob = s.ground[i]!;
      ob.x -= dx + (ob.type === 'rider' && !opts.demo ? (ob.speed ?? 45) * riderBoost() * dt : 0);
      if (ob.fixAnim && ob.fixAnim > 0) ob.fixAnim = Math.max(0, ob.fixAnim - dt);

      const overlaps = ob.x + 4 < s.playerX + PLAYER_HALF && ob.x + ob.w - 4 > s.playerX - PLAYER_HALF;
      if (overlaps && !ob.hit && !ob.fixed && ob.lane !== 'both' && ob.lane === lane) {
        if (ob.type === 'pothole') {
          ob.hit = true;
          takeDamage('Buraco! Troque de faixa ou denuncie no Multei para cobrir.');
        } else if (ob.type === 'scooter' || ob.type === 'bin') {
          ob.hit = true;
          takeDamage(ob.type === 'scooter' ? 'Patinete largado no caminho!' : 'Lixeira no meio da calçada!');
        } else if (ob.type === 'person') {
          ob.hit = true;
          takeDamage('Pessoa parada no piso tátil! Contorne pelo meio-fio.');
        } else if (ob.type === 'rider') {
          ob.hit = true;
          takeDamage('Patinete em cima do piso tátil! Desvie pelo meio-fio.');
        } else if (ob.type === 'tactile' && opts.profile === 'baixa_visao') {
          ob.hit = true;
          takeDamage('Piso tátil quebrado! Sem a guia, você perdeu a referência.');
        } else if (ob.type === 'tactile' && opts.profile === 'muleta') {
          ob.hit = true;
          takeDamage('Piso tátil quebrado! A muleta escorregou no buraco do piso.');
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
        opts.hooks.toast('Bônus de tempo! +5 segundos.');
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
    update
  };
}

export type MulteiRunEngine = ReturnType<typeof createRunEngine>;
