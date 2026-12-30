/**
 * Renderização do Multei Run HD em canvas: cena lógica de 270 px de altura desenhada com sprites
 * (paralaxe em 4 camadas, calçada com piso tátil, obstáculos, vagas PcD e personagem com troca de paleta).
 * O contexto já chega escalado (ctx.setTransform) e com imageSmoothingEnabled = false.
 */
import { getFrame, getRecoloredSheet, getSprite, type AtlasFrame } from './multeiRunAssets';
import { bridgeParts, createInitialState, crosswalkGeometry, isDenunciavel, isRampBridge, sweetSpotX } from './multeiRunEngine';
import {
  FAR_PARALLAX,
  GROUND_TOP,
  LANE_FEET,
  NEAR_PARALLAX,
  NPC_SHEET_KEY,
  PARKED_BASE,
  PERFECT_TOLERANCE,
  POLAROID_FADE,
  POWER_ANTICIPATION,
  POWER_WARNING,
  OBSTACLE_FADE_IN,
  OBSTACLE_FADE_OUT,
  SLOW_REPORT_SECONDS,
  SCENE_H,
  STREET_PARALLAX,
  STREET_TOP,
  TRAFFIC_BASE,
  CURB_DROP_PX,
  TRAFFIC_SCALE,
  TRAFFIC_WHEELS,
  walkCycleFor,
  reportFrameFor,
  type GroundObstacle,
  type MulteiRunProfileId,
  type MulteiRunState
} from './multeiRunConfig';

export interface CharacterLook {
  sheetKey: string;
  skin: string;
  shirt: string;
  /** perfis com ciclo próprio de quadros */
  wheelchair: boolean;
  profile?: MulteiRunProfileId;
  /** folha usada durante o power-up (null = só efeito sobreposto) */
  powerKey?: string | null;
}

const WALK_FRAMES = 6;
const DECK_RATIO = 0.43;
/** quanto o céu sobe (px da imagem) para as nuvens aparecerem acima dos prédios */
const SKY_LIFT = 52;
/** altura da calçada (parte opaca do ground_sidewalk); as peças da esquina são ajustadas a ela */
const SIDEWALK_H = 75;
/** Colunas (início, fim) de cada peça de esquina que diferem da calçada plana: 0/1 com degrau, 2/3 com rebaixamento */
const CURB_EDGE_COLS: Record<number, [number, number]> = { 0: [44, 64], 1: [0, 16], 2: [28, 68], 3: [0, 32] };
/** px lógicos percorridos por quadro de caminhada (pés acompanham o chão) */
const STRIDE = 6.5;
const STRIDE_WHEELCHAIR = 8;

/** Escala do canvas para encaixar posições em pixels físicos: rolagem suave sem perder a nitidez */
let snapScale = 1;
const snap = (v: number) => Math.round(v * snapScale) / snapScale;

/** Opacidade do obstáculo (fade in ao entrar depois do Modo Especial) */
const obAlpha = (ob: GroundObstacle) => (ob.fadeIn && ob.fadeIn > 0 ? 1 - ob.fadeIn / OBSTACLE_FADE_IN : 1);

function withAlpha(ctx: CanvasRenderingContext2D, alpha: number, draw: () => void) {
  if (alpha >= 1) {
    draw();
    return;
  }
  if (alpha <= 0) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * alpha;
  draw();
  ctx.globalAlpha = prev;
}

export function walkFrameFor(dist: number, look: CharacterLook): number {
  const stride = look.wheelchair ? STRIDE_WHEELCHAIR : STRIDE;
  const cycle = walkCycleFor(look.sheetKey);
  // ciclos mais curtos usam passos proporcionalmente mais longos para manter a cadência
  const step = stride * (WALK_FRAMES / cycle.length);
  return cycle[Math.floor(Math.max(0, dist) / step) % cycle.length] ?? 0;
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  key: string,
  index: number,
  x: number,
  y: number,
  opts: { w?: number; h?: number; source?: CanvasImageSource | null; alpha?: number } = {}
): AtlasFrame | null {
  const f = getFrame(key, index);
  const src = opts.source || getSprite(key);
  if (!f || !src) return f;
  const w = opts.w ?? f.w;
  const h = opts.h ?? f.h;
  // o alpha se multiplica pelo do contexto (permite fade de grupos inteiros)
  const prevAlpha = ctx.globalAlpha;
  if (opts.alpha !== undefined) ctx.globalAlpha = prevAlpha * opts.alpha;
  ctx.drawImage(src, f.x, f.y, f.w, f.h, snap(x), snap(y), snap(w), snap(h));
  if (opts.alpha !== undefined) ctx.globalAlpha = prevAlpha;
  return f;
}

function tileLayer(ctx: CanvasRenderingContext2D, key: string, offset: number, y: number, sceneW: number) {
  const img = getSprite(key);
  if (!img) return;
  const w = img.naturalWidth;
  const start = -(((offset % w) + w) % w);
  for (let x = start; x < sceneW; x += w) {
    ctx.drawImage(img, snap(x), snap(y));
  }
}

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Símbolo de cadeira de rodas em pixel (branco) */
function wheelchairGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1) {
  const p = (gx: number, gy: number, gw: number, gh: number) => rect(ctx, x + gx * s, y + gy * s, gw * s, gh * s, '#FFFFFF');
  p(2, 0, 2, 2);
  p(2, 2, 2, 3);
  p(2, 4, 4, 1);
  p(5, 4, 1, 3);
  p(0, 4, 1, 3);
  p(1, 7, 4, 1);
}

function drawClock(ctx: CanvasRenderingContext2D, cx: number, cy: number, pulse: number) {
  ctx.fillStyle = `rgba(244, 180, 0, ${0.25 + pulse * 0.25})`;
  ctx.beginPath();
  ctx.arc(Math.round(cx), Math.round(cy), 10 + pulse * 1.5, 0, Math.PI * 2);
  ctx.fill();
  rect(ctx, cx - 6, cy - 7, 12, 14, '#F4B400');
  rect(ctx, cx - 7, cy - 6, 14, 12, '#F4B400');
  rect(ctx, cx - 5, cy - 5, 10, 10, '#FFFFFF');
  rect(ctx, cx - 0.5, cy - 4, 1, 4, '#4A094B');
  rect(ctx, cx, cy - 0.5, 3, 1, '#16A34A');
  rect(ctx, cx - 2, cy - 10, 4, 2, '#4A094B');
}

// ---------------------------------------------------------------------------
// Cenário
// ---------------------------------------------------------------------------
function drawBackground(ctx: CanvasRenderingContext2D, s: MulteiRunState) {
  const sky = getSprite('bg_sky');
  if (sky) {
    const sx = Math.max(0, Math.round((sky.naturalWidth - s.sceneW) / 2));
    // o céu sobe: as nuvens (meio da imagem) ficam visíveis acima dos prédios
    const lift = SKY_LIFT;
    ctx.drawImage(sky, sx, lift, s.sceneW, SCENE_H - lift, 0, 0, s.sceneW, SCENE_H - lift);
  } else {
    rect(ctx, 0, 0, s.sceneW, SCENE_H, '#EFE7EC');
  }
  const far = getSprite('bg_far');
  const near = getSprite('bg_near');
  if (far) tileLayer(ctx, 'bg_far', s.scroll * FAR_PARALLAX + 40, STREET_TOP - 4 - far.naturalHeight, s.sceneW);
  if (near) tileLayer(ctx, 'bg_near', s.scroll * NEAR_PARALLAX + 90, STREET_TOP + 4 - near.naturalHeight, s.sceneW);
  tileLayer(ctx, 'bg_street', s.scroll * STREET_PARALLAX + 30, STREET_TOP, s.sceneW);
}

function drawTraffic(ctx: CanvasRenderingContext2D, s: MulteiRunState) {
  for (const car of s.traffic) {
    const f = getFrame('cars_traffic', car.model);
    if (!f) continue;
    // faixa mais distante: menor que os carros estacionados
    const k = TRAFFIC_SCALE;
    const w = f.w * k, h = f.h * k;
    const y = TRAFFIC_BASE - h;
    drawFrame(ctx, 'cars_traffic', car.model, car.x, y, { w, h });
    // rodas girando (o carro anda para a direita: giro no sentido horário)
    const wheels = TRAFFIC_WHEELS[car.model];
    const wf = getFrame('car_wheel', 0);
    if (!wheels || !wf) continue;
    const frames = 8;
    const circumference = Math.PI * 2 * wheels.r * k;
    const idx = Math.floor(((car.dist % (circumference / 5)) / (circumference / 5)) * frames) % frames;
    const size = (wheels.r * 2 + 1) * k;
    for (const wx of wheels.xs) {
      drawFrame(ctx, 'car_wheel', idx, car.x + wx * k - size / 2, y + wheels.y * k - size / 2, { w: size, h: size });
    }
  }
}

function drawParked(ctx: CanvasRenderingContext2D, s: MulteiRunState) {
  // placas ficam na calçada do outro lado, atrás dos carros
  for (const slot of s.parked) {
    if (!slot.pcd) continue;
    const sign = getFrame('pcd_sign', 1);
    if (sign) drawFrame(ctx, 'pcd_sign', 1, slot.x + 2, PARKED_BASE - 6 - sign.h);
  }
  for (const slot of s.parked) {
    if (slot.pcd) {
      // faixa azul da vaga no asfalto
      rect(ctx, slot.x + 2, PARKED_BASE - 7, slot.w - 10, 5, '#2D6BC9');
      wheelchairGlyph(ctx, slot.x + slot.w / 2 - 4, PARKED_BASE - 7, 0.6);
    }
    if (slot.car !== null) {
      const f = getFrame('cars_parked', slot.car);
      if (f) {
        const carX = slot.x + Math.round((slot.w - f.w) / 2) - 4;
        const carY = PARKED_BASE - f.h;
        drawFrame(ctx, 'cars_parked', slot.car, carX, carY);
        if (slot.credential) {
          drawFrame(ctx, 'credential', 0, carX + Math.round(f.w * 0.6), carY + 6);
        }
        if (slot.reported && !slot.credential) {
          // selo de registro feito
          rect(ctx, carX + f.w / 2 - 6, carY - 12, 12, 10, '#0F766E');
          rect(ctx, carX + f.w / 2 - 3, carY - 7, 2, 2, '#FFFFFF');
          rect(ctx, carX + f.w / 2 - 1, carY - 6, 2, 2, '#FFFFFF');
          rect(ctx, carX + f.w / 2 + 1, carY - 9, 2, 3, '#FFFFFF');
        }
      }
    }
  }
}

function drawCrosswalk(ctx: CanvasRenderingContext2D, ob: GroundObstacle) {
  const g = crosswalkGeometry(ob);
  const accessible = Boolean(ob.hasRamp || ob.fixed);
  const road = getSprite('crosswalk_road');

  // asfalto com a faixa de pedestres (recortado na largura da travessia)
  if (road) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(snap(g.roadX), GROUND_TOP, snap(g.roadW), SCENE_H - GROUND_TOP);
    ctx.clip();
    for (let x = g.roadX; x < g.roadX + g.roadW; x += road.naturalWidth) ctx.drawImage(road, snap(x), GROUND_TOP);
    rect(ctx, g.roadX, GROUND_TOP + road.naturalHeight, g.roadW, SCENE_H - GROUND_TOP - road.naturalHeight, '#4A4853');
    ctx.restore();
  }
  // rua transversal livre acima da travessia (sem vagas)
  rect(ctx, g.roadX, STREET_TOP + 26, g.roadW, GROUND_TOP - STREET_TOP - 26, '#5A5864');

  // fim e começo da calçada: com rebaixamento azul ou com degrau
  const endIdx = accessible ? 2 : 0;
  const startIdx = accessible ? 3 : 1;
  const end = getFrame('curb_parts', endIdx);
  const start = getFrame('curb_parts', startIdx);
  // Peças da esquina: desenhadas na altura da calçada e só na parte que muda (borda arredondada,
  // degrau ou rebaixamento). O trecho plano fica com o ladrilho contínuo da calçada, sem emenda.
  const src = getSprite('curb_parts');
  const part = (idx: number, f: AtlasFrame | null, destRight: number | null, destLeft: number | null) => {
    if (!f || !src) return;
    const [c0, c1] = CURB_EDGE_COLS[idx] ?? [0, f.w];
    const cw = c1 - c0;
    const dx = destRight !== null ? destRight - (f.w - c0) : (destLeft as number) - c0;
    // asfalto por baixo: onde a peça é vazada (fora da curva do meio-fio) aparece a rua, não a calçada
    rect(ctx, dx, GROUND_TOP, cw, SIDEWALK_H, '#5C5F6B');
    ctx.drawImage(src, f.x + c0, f.y, cw, f.h, snap(dx), GROUND_TOP, snap(cw), SIDEWALK_H);
  };
  part(endIdx, end, g.roadX, null);
  part(startIdx, start, null, g.roadX + g.roadW);

  if (!accessible) {
    // placa clara de falta de rampa antes da travessia
    const sign = getFrame('no_ramp_sign', 0);
    if (sign) drawFrame(ctx, 'no_ramp_sign', 0, g.roadX - sign.w - 2, LANE_FEET[0] - 6 - sign.h);
  }

  if (ob.fixAnim && ob.fixAnim > 0) {
    ctx.fillStyle = `rgba(255,255,255,${ob.fixAnim})`;
    ctx.fillRect(snap(ob.x), GROUND_TOP, snap(ob.w), SCENE_H - GROUND_TOP);
  }
}

function drawBridge(ctx: CanvasRenderingContext2D, ob: GroundObstacle) {
  const key = isRampBridge(ob) ? 'bridge_ramp' : 'bridge_stairs';
  const parts = bridgeParts(key);
  const base = LANE_FEET[1] + 6;
  let x = ob.x;
  const up = getFrame(key, 0);
  const mid = getFrame(key, 1);
  const down = getFrame(key, 2);
  if (up) drawFrame(ctx, key, 0, x, base - up.h);
  x += parts.upW - 1;
  if (mid) drawFrame(ctx, key, 1, x, base - mid.h);
  x += parts.midW - 1;
  if (down) drawFrame(ctx, key, 2, x, base - down.h);
}

/** Altura da passarela onde os pés pisam */
export function bridgeDeckY(): number {
  const parts = bridgeParts('bridge_stairs');
  const base = LANE_FEET[1] + 6;
  return base - parts.h + Math.round(parts.h * DECK_RATIO);
}

function drawGroundItem(ctx: CanvasRenderingContext2D, ob: GroundObstacle, look: { npc: CanvasImageSource | null }) {
  const laneFeet = ob.lane === 'both' ? (LANE_FEET[0] + LANE_FEET[1]) / 2 + 4 : LANE_FEET[ob.lane];
  switch (ob.type) {
    case 'pothole': {
      const f = getFrame('obstacles_problem', 0);
      if (!f) return;
      const y = laneFeet - f.h + 6;
      drawFrame(ctx, 'obstacles_problem', 0, ob.x, y);
      if (ob.fixed) {
        const plank = getFrame('obstacles_fixed', 0);
        if (plank) drawFrame(ctx, 'obstacles_fixed', 0, ob.x - 4, y + f.h / 2 - plank.h / 2, { w: f.w + 8 });
      }
      break;
    }
    case 'hole_full': {
      const f = getFrame('obstacles_problem', 1);
      if (!f) return;
      const y = GROUND_TOP + 30;
      drawFrame(ctx, 'obstacles_problem', 1, ob.x, y);
      if (ob.fixed) {
        // passagem pela tábua na linha de baixo; sinalização bloqueia a linha de cima
        const plank = getFrame('obstacles_fixed', 0);
        if (plank) drawFrame(ctx, 'obstacles_fixed', 0, ob.x - 6, LANE_FEET[1] - plank.h / 2 - 3, { w: f.w + 12, h: plank.h + 2 });
        const barrier = getFrame('obstacles_fixed', 1);
        if (barrier) drawFrame(ctx, 'obstacles_fixed', 1, ob.x + f.w / 2 - barrier.w / 2, LANE_FEET[0] - barrier.h + 2);
      }
      break;
    }
    case 'tactile': {
      // consertado: some e fica o piso tátil contínuo da própria calçada
      if (ob.fixed) return;
      const f = getFrame('obstacles_problem', 2);
      if (!f) return;
      const stripCenter = GROUND_TOP + 38;
      drawFrame(ctx, 'obstacles_problem', 2, ob.x, stripCenter - f.h / 2);
      break;
    }
    case 'scooter':
    case 'bin': {
      if (ob.fixed && !(ob.fixAnim && ob.fixAnim > 0)) return;
      const idx = ob.type === 'scooter' ? 4 : 5;
      const f = getFrame('obstacles_problem', idx);
      if (!f) return;
      drawFrame(ctx, 'obstacles_problem', idx, ob.x, laneFeet - f.h + 2, {
        alpha: ob.fixed ? Math.max(0, (ob.fixAnim || 0) / 0.45) : undefined
      });
      break;
    }
    case 'rider': {
      const idx = Math.floor(ob.x / 14) % 2 === 0 ? 0 : 1;
      const f = getFrame('rider', Math.abs(idx));
      if (!f) return;
      rect(ctx, ob.x + 4, laneFeet - 2, f.w - 8, 3, 'rgba(30,30,36,0.18)');
      drawFrame(ctx, 'rider', Math.abs(idx), ob.x, laneFeet - f.h + 2);
      break;
    }
    case 'person': {
      const f = getFrame(NPC_SHEET_KEY, 0);
      if (!f || !look.npc) return;
      rect(ctx, ob.x + 2, laneFeet - 2, f.w - 4, 3, 'rgba(30,30,36,0.18)');
      drawFrame(ctx, NPC_SHEET_KEY, 0, ob.x, laneFeet - f.h, { source: look.npc });
      break;
    }
    default:
      break;
  }
}

function drawFixEffect(ctx: CanvasRenderingContext2D, ob: GroundObstacle) {
  if (!ob.fixAnim || ob.fixAnim <= 0) return;
  const progress = 1 - ob.fixAnim / 0.45;
  const cx = ob.x + ob.w / 2;
  const cy = ob.type.startsWith('bridge') ? GROUND_TOP + 10 : GROUND_TOP + 34;
  const debrisFrames = [2, 3, 4, 5, 6];
  const idx = debrisFrames[Math.min(debrisFrames.length - 1, Math.floor(progress * debrisFrames.length))]!;
  const f = getFrame('fx', idx);
  if (f) drawFrame(ctx, 'fx', idx, cx - f.w / 2, cy - f.h / 2);
  if (progress < 0.4) {
    const sp = getFrame('fx', 1);
    if (sp) drawFrame(ctx, 'fx', 1, cx - sp.w / 2, cy - sp.h / 2 - 6);
  }
}

// ---------------------------------------------------------------------------
// Personagem
// ---------------------------------------------------------------------------
export function playerFeetY(s: MulteiRunState): number {
  const laneY = LANE_FEET[0] + (LANE_FEET[1] - LANE_FEET[0]) * s.laneT + (s.curbDrop || 0) * CURB_DROP_PX;
  if (s.elevation <= 0) return laneY;
  return laneY + (bridgeDeckY() - laneY) * s.elevation;
}

/** Ondas do sonar saindo da ponta da bengala, com eco dourado nas barreiras */
function drawSonar(ctx: CanvasRenderingContext2D, s: MulteiRunState, feet: number) {
  const cx = s.playerX + 6;
  const cy = feet - 2;
  const period = 1.26;
  for (let k = 0; k < 3; k++) {
    const age = ((s.animT + (k * period) / 3) % period) / period;
    const ease = 1 - (1 - age) ** 2;
    const rx = 6 + ease * 92;
    const ry = 2 + ease * 14;
    const steps = Math.round(rx * 1.6);
    ctx.fillStyle = age < 0.15 ? '#FFFFFF' : '#B846B0';
    const size = age < 0.5 ? 2 : 1;
    const prev = ctx.globalAlpha;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = -Math.PI / 2 + u * Math.PI;
      ctx.globalAlpha = prev * (1 - age) * 0.9 * (0.35 + 0.65 * Math.sin(u * Math.PI));
      ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), size, 1);
    }
    ctx.globalAlpha = prev;
    for (const ob of s.ground) {
      const tx = ob.x + 8;
      if (!isDenunciavel(ob) || Math.abs(tx - cx - rx) > 6) continue;
      const ty = ob.lane === 'both' ? feet - 12 : LANE_FEET[ob.lane] - 14;
      rect(ctx, tx - 4, ty, 9, 1, '#FFDE6E');
      rect(ctx, tx, ty - 4, 1, 9, '#FFDE6E');
    }
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, s: MulteiRunState, look: CharacterLook) {
  const baseW = getFrame(look.sheetKey, 0)?.w ?? 40;
  const pw = s.power;
  // equipamento visível: surge depois da antecipação e pisca cada vez mais rápido no fim
  let equipped = Boolean(pw && (pw.reduced || pw.elapsed >= POWER_ANTICIPATION));
  if (pw && equipped && !pw.reduced && pw.t < POWER_WARNING) {
    const u = POWER_WARNING - pw.t;
    if (Math.floor(u * 6 + u * u * 6) % 2 === 1) equipped = false;
  }
  const powerSheet = equipped && look.powerKey ? getRecoloredSheet(look.powerKey, look.skin, look.shirt) : null;
  const key = powerSheet && look.powerKey ? look.powerKey : look.sheetKey;
  const sheet = powerSheet ?? getRecoloredSheet(look.sheetKey, look.skin, look.shirt);
  if (!sheet) return;

  const palm = Boolean(powerSheet) && look.profile === 'braco_com' && s.palm > 0;
  const reporting = !pw && (s.reportPose > 0 || s.reportPending > 0);
  const frameIdx = reporting
    ? reportFrameFor(look.sheetKey)
    : palm
      ? 12
      : s.moving
        ? walkFrameFor(s.walkDist, { ...look, sheetKey: key })
        : walkCycleFor(key)[0] ?? 0;
  const f = getFrame(key, frameIdx);
  if (!f) return;
  const feet = playerFeetY(s);
  const blink = s.invuln > 0 && Math.floor(s.invuln * 12) % 2 === 0;
  if (blink) return;
  // folhas de power-up podem ser mais largas: alinha pela borda esquerda do corpo original
  const left = s.playerX - (powerSheet ? baseW : f.w) / 2;
  rect(ctx, s.playerX - baseW / 2 + 4, feet - 2, baseW - 8, 3, 'rgba(30,30,36,0.22)');

  if (equipped && look.profile === 'baixa_visao') drawSonar(ctx, s, feet);

  ctx.save();
  if (pw && !pw.reduced && pw.elapsed < 0.6) {
    // antecipação (agacha) e surgimento (estica, passa do ponto e assenta), preservando o volume
    const e = pw.elapsed;
    const sy =
      e < POWER_ANTICIPATION
        ? 1 - 0.16 * Math.sin((e / POWER_ANTICIPATION) * (Math.PI / 2))
        : 1 + 0.16 * Math.exp(-(e - POWER_ANTICIPATION) * 7) * Math.cos((e - POWER_ANTICIPATION) * 22);
    const glow = Math.max(0, 1 - Math.abs(e - POWER_ANTICIPATION) / 0.35);
    ctx.fillStyle = `rgba(244, 180, 0, ${0.4 * glow})`;
    ctx.beginPath();
    ctx.ellipse(s.playerX, feet - 32, 16 + e * 50, 34 + e * 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(s.playerX, feet);
    ctx.scale(1 / sy, sy);
    ctx.translate(-s.playerX, -feet);
  }

  if (equipped && look.profile === 'cadeira_rodas') {
    const tx = left + 11 - 28;
    const ty = feet - f.h + 25;
    // rastro de energia solto para trás
    for (let i = 0; i < 6; i++) {
      const age = (s.animT * 1.6 + i / 6) % 1;
      const col = i % 2 ? '244, 180, 0' : '184, 70, 176';
      rect(ctx, tx - age * 38, ty + 6 + Math.sin(i * 2.4 + age * 3) * 4, age < 0.5 ? 2 : 1, 1, `rgba(${col}, ${1 - age})`);
    }
    drawFrame(ctx, 'pu_thruster', Math.floor(s.animT * 14) % 6, tx, ty);
  }

  drawFrame(ctx, key, frameIdx, left, feet - f.h, { source: sheet });

  if (equipped && look.profile === 'nanismo') {
    // flutua em oito deitado, acima e à frente da cabeça
    const x = left + 22 + Math.sin(s.animT * 2.5) * 4;
    const y = feet - f.h - 8 + Math.sin(s.animT * 5) * 2;
    drawFrame(ctx, 'pu_drone', Math.floor(s.animT * 16) % 4, x, y);
  }
  if (equipped && look.profile === 'deficiencia_oculta') {
    // ruído chegando por trás e se apagando na concha
    const age = (s.animT * 1.6) % 1;
    const r = 11 - age * 7;
    for (let i = -3; i <= 3; i++) {
      const a = Math.PI + (i / 10) * Math.PI;
      rect(ctx, left + 12 + Math.cos(a) * r, feet - 63 + Math.sin(a) * r, 1, 1, `rgba(184, 70, 176, ${0.8 * (1 - age)})`);
    }
  }
  if (palm) {
    // repulsor na palma: núcleo branco, anel dourado e halo roxo se abrindo
    const x = left + f.w - 2;
    const y = feet - f.h + 26;
    const u = 1 - s.palm / 0.28;
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(184, 70, 176, ${1 - u})`;
    ctx.beginPath();
    ctx.arc(x, y, 3 + u * 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 222, 110, ${1 - u * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, 2 + u * 4, 0, Math.PI * 2);
    ctx.stroke();
    rect(ctx, x - 1, y - 1, 2, 2, '#FFFFFF');
  }
  ctx.restore();

  if (s.reportPending > 0) {
    const barW = 44;
    const pct = Math.max(0, Math.min(1, 1 - s.reportPending / SLOW_REPORT_SECONDS));
    const bx = s.playerX - barW / 2;
    const by = feet - f.h - 12;
    rect(ctx, bx - 1, by - 1, barW + 2, 6, 'rgba(30,30,36,0.85)');
    rect(ctx, bx, by, barW * pct, 4, '#F4B400');
  }
}

/** Badge do título (0 = Olheiro … 4 = Lenda) ou foguete (5), em pixel nítido */
export function drawReward(ctx: CanvasRenderingContext2D, index: number, x: number, y: number, size: number) {
  const f = getFrame('rewards', index);
  const src = getSprite('rewards');
  if (!f || !src) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, f.x, f.y, f.w, f.h, x, y, size, size);
}

// ---------------------------------------------------------------------------
// Quadro completo
// ---------------------------------------------------------------------------
export function renderMulteiRun(ctx: CanvasRenderingContext2D, s: MulteiRunState, look: CharacterLook) {
  ctx.imageSmoothingEnabled = false;
  snapScale = Math.max(1, ctx.getTransform().a || 1);
  drawBackground(ctx, s);
  drawTraffic(ctx, s);
  drawParked(ctx, s);
  // sarjeta/asfalto abaixo do meio-fio (a peça da calçada tem o bueiro vazado)
  rect(ctx, 0, GROUND_TOP + 70, s.sceneW, SCENE_H - GROUND_TOP - 70, '#4A4853');
  tileLayer(ctx, 'ground_sidewalk', s.scroll + 60, GROUND_TOP, s.sceneW);
  // Modo Especial: pavimento perfeito entra e sai com transição suave
  if (s.special) {
    const a = Math.max(0, Math.min(1, s.special.elapsed / 0.4, s.special.t / 0.4));
    if (a > 0) {
      ctx.globalAlpha = a;
      tileLayer(ctx, 'ground_perfect', s.scroll + 60, GROUND_TOP, s.sceneW);
      ctx.globalAlpha = 1;
    }
  }

  for (const ob of s.ground) if (ob.type === 'crosswalk') withAlpha(ctx, obAlpha(ob), () => drawCrosswalk(ctx, ob));
  for (const ob of s.ground) if (ob.type === 'bridge_stairs' || ob.type === 'bridge_ramp') withAlpha(ctx, obAlpha(ob), () => drawBridge(ctx, ob));
  // obstáculos removidos pelo Modo Especial: somem em fade out
  for (const g of s.ghosts) {
    const a = Math.max(0, (g.fadeOut ?? 0) / OBSTACLE_FADE_OUT);
    withAlpha(ctx, a, () => {
      if (g.type === 'crosswalk') drawCrosswalk(ctx, g);
      else if (g.type === 'bridge_stairs' || g.type === 'bridge_ramp') drawBridge(ctx, g);
      else drawGroundItem(ctx, g, { npc: getRecoloredSheet(NPC_SHEET_KEY, '#9A5F3A', '#C2410C') });
    });
  }
  drawGroundDecals(ctx, s);

  const npc = getRecoloredSheet(NPC_SHEET_KEY, '#9A5F3A', '#C2410C');
  const feet = playerFeetY(s);
  const items = s.ground
    .filter((ob) => ob.type !== 'crosswalk' && !ob.type.startsWith('bridge'))
    .map((ob) => ({
      ob,
      // itens rentes ao chão (buracos e piso tátil) ficam sempre por baixo do personagem
      base:
        ob.type === 'pothole' || ob.type === 'tactile' || ob.type === 'hole_full'
          ? -1000
          : ob.lane === 'both'
            ? LANE_FEET[1] - 4
            : LANE_FEET[ob.lane]
    }))
    .sort((a, b) => a.base - b.base);

  let playerDrawn = false;
  for (const item of items) {
    if (!playerDrawn && item.base > feet && s.elevation === 0) {
      drawPlayer(ctx, s, look);
      playerDrawn = true;
    }
    withAlpha(ctx, obAlpha(item.ob), () => drawGroundItem(ctx, item.ob, { npc }));
  }
  if (!playerDrawn) drawPlayer(ctx, s, look);

  for (const b of s.bonuses) {
    if (b.collected) continue;
    const pulse = (Math.sin(s.walkTime * 6) + 1) / 2;
    drawClock(ctx, b.x, LANE_FEET[b.lane] - 12, pulse);
  }
  drawPickups(ctx, s);

  for (const ob of s.ground) drawFixEffect(ctx, ob);
  for (const p of s.sparks) rect(ctx, p.x, p.y, p.size, p.size, withOpacity(p.color, p.life / p.max));

  for (const beam of s.beams) {
    const f = getFrame('fx', 0);
    if (!f) continue;
    const dx = beam.toX - beam.fromX;
    const dy = beam.toY - beam.fromY;
    const len = Math.max(8, Math.hypot(dx, dy));
    ctx.save();
    ctx.translate(Math.round(beam.fromX), Math.round(beam.fromY));
    ctx.rotate(Math.atan2(dy, dx));
    ctx.globalAlpha = Math.min(1, beam.life / 0.15);
    const src = getSprite('fx');
    if (src) ctx.drawImage(src, f.x, f.y, f.w, f.h, 0, -f.h / 2, len, f.h);
    ctx.restore();
  }

  for (const p of s.popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.font = 'bold 8px Poppins, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = Math.ceil(ctx.measureText(p.text).width) + 10;
    const px = Math.round(p.x - tw / 2);
    const py = Math.round(p.y - 7);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(px, py, tw, 14, 7);
    else ctx.rect(px, py, tw, 14);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(p.text, Math.round(p.x), Math.round(p.y) + 0.5);
    ctx.restore();
  }

  if (s.flash > 0) {
    ctx.fillStyle = `rgba(255, 244, 214, ${s.flash * 0.5})`;
    ctx.fillRect(0, 0, s.sceneW, SCENE_H);
  }
  drawAlert(ctx, s);
  drawPolaroid(ctx, s);
}

// ---------------------------------------------------------------------------
// Combo, Foto Perfeita, borboleta, Modo Especial e polaroide
// ---------------------------------------------------------------------------
/** Câmera da Foto Perfeita (vai de invisível a 100% conforme o personagem chega) e pegadas dos Selos */
function drawGroundDecals(ctx: CanvasRenderingContext2D, s: MulteiRunState) {
  const steps = getFrame('extras', 6);
  const cam = getFrame('extras', 0);
  const playerLaneFeet = LANE_FEET[0] + (LANE_FEET[1] - LANE_FEET[0]) * s.laneT;
  for (const ob of s.ground) {
    // Selos de Acessibilidade: pegadas na faixa segura antes do obstáculo
    if (ob.trail && !ob.fixed && !ob.hit && steps && (ob.lane === 0 || ob.lane === 1)) {
      const safe = ob.lane === 0 ? 1 : 0;
      const y = LANE_FEET[safe] - 4;
      for (let k = 1; k <= 4; k++) {
        const x = ob.x - 6 - k * 22;
        if (x < -12 || x > s.sceneW) continue;
        drawFrame(ctx, 'extras', 6, x, y + (k % 2 === 0 ? 2 : 0), { alpha: 0.85 });
      }
    }
    if (!cam || ob.hit || ob.missed || !isDenunciavel(ob)) continue;
    const x = sweetSpotX(ob);
    const dist = x - s.playerX;
    const alpha = dist >= 0 ? Math.max(0, Math.min(1, 1 - dist / 140)) : Math.max(0, 1 + dist / 24);
    if (alpha <= 0.02) continue;
    const feet = ob.lane === 'both' ? playerLaneFeet : LANE_FEET[ob.lane];
    const y = feet - cam.h / 2 - 2;
    if (Math.abs(dist) <= PERFECT_TOLERANCE) {
      // ponto exato: halo amarelo
      ctx.fillStyle = 'rgba(244, 180, 0, 0.45)';
      ctx.fillRect(snap(x - cam.w / 2 - 2), snap(y - 2), cam.w + 4, cam.h + 4);
    }
    drawFrame(ctx, 'extras', 0, x - cam.w / 2, y, { alpha });
  }
}

const withOpacity = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, a))})`;
};

function drawPickups(ctx: CanvasRenderingContext2D, s: MulteiRunState) {
  const rk = s.rocket;
  if (rk) {
    const f = getFrame('rewards', 5);
    if (f) {
      const alpha = rk.fade !== null ? Math.max(0, rk.fade / 0.4) : 1;
      const feet = LANE_FEET[rk.lane];
      const y = feet - f.h - 10 + Math.sin(s.animT * 4) * 3;
      ctx.fillStyle = `rgba(244, 180, 0, ${0.3 * alpha})`;
      ctx.beginPath();
      ctx.arc(Math.round(rk.x), Math.round(y + f.h / 2), 15 + Math.sin(s.animT * 6) * 2, 0, Math.PI * 2);
      ctx.fill();
      rect(ctx, rk.x - 6, feet - 3, 12, 2, `rgba(30,30,36,${0.18 * alpha})`);
      drawFrame(ctx, 'rewards', 5 + (Math.floor(s.animT * 10) % 2), rk.x - f.w / 2, y, { alpha });
    }
  }
  const bf = s.butterfly;
  if (bf) {
    const f = getFrame('butterfly', 0);
    if (f) {
      const idx = Math.floor(s.animT * 12) % 8;
      const alpha = bf.fade !== null ? Math.max(0, bf.fade / 0.4) : 1;
      const y = LANE_FEET[0] - 40 + Math.sin(s.animT * 3) * 3;
      // brilho suave atrás da borboleta
      ctx.fillStyle = `rgba(184, 70, 176, ${0.18 * alpha})`;
      ctx.beginPath();
      ctx.arc(Math.round(bf.x), Math.round(y + f.h / 2), 13 + Math.sin(s.animT * 5) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      drawFrame(ctx, 'butterfly', idx, bf.x - f.w / 2, y, { alpha });
    }
  }
  for (const c of s.collectibles) {
    if (c.collected) continue;
    const idx = c.kind === 'heart' ? 2 : 3 + c.kind;
    const f = getFrame('extras', idx);
    if (!f) continue;
    const alpha = c.fade !== null ? Math.max(0, c.fade / 0.4) : 1;
    const bob = Math.sin(s.animT * 4 + c.x * 0.05) * 2;
    const y = LANE_FEET[c.lane] - f.h - 8 + bob;
    rect(ctx, c.x - 5, LANE_FEET[c.lane] - 3, 10, 2, `rgba(30,30,36,${0.18 * alpha})`);
    drawFrame(ctx, 'extras', idx, c.x - f.w / 2, y, { alpha });
    // cintilar
    if (Math.floor(s.animT * 6 + c.x) % 4 === 0) rect(ctx, c.x + f.w / 2 - 1, y - 1, 2, 2, `rgba(255,255,255,${alpha})`);
  }
}

/** Alerta "!" na borda direita antes de barreiras grandes */
function drawAlert(ctx: CanvasRenderingContext2D, s: MulteiRunState) {
  if (!s.alertOn) return;
  const f = getFrame('extras', 1);
  if (!f) return;
  const pulse = (Math.sin(s.animT * 10) + 1) / 2;
  const x = s.sceneW - f.w - 6;
  const y = GROUND_TOP - f.h - 10 + Math.round(pulse * 2);
  drawFrame(ctx, 'extras', 1, x, y, { alpha: 0.7 + pulse * 0.3 });
}

/** Polaroide da IA do Multei (1ª denúncia de carro): foto com placa tarjada e contagem */
function drawPolaroid(ctx: CanvasRenderingContext2D, s: MulteiRunState) {
  const p = s.polaroid;
  if (!p) return;
  const f = getFrame('polaroids', p.model);
  const alpha = p.t < POLAROID_FADE ? Math.max(0, p.t / POLAROID_FADE) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(30, 27, 36, 0.6)';
  ctx.fillRect(0, 0, s.sceneW, SCENE_H);
  if (f) {
    const size = Math.min(f.w, SCENE_H - 40);
    const x = Math.round((s.sceneW - size) / 2);
    const y = Math.round((SCENE_H - size) / 2) - 4;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + 3, y + 4, size, size);
    drawFrame(ctx, 'polaroids', p.model, x, y, { w: size, h: size });
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 7px Poppins, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4A094B';
    ctx.fillText('Placa tarjada pela IA do Multei ✓', x + size / 2, y + size * 0.91);
    // contagem 3…2…1
    const n = Math.max(1, Math.ceil(p.t - POLAROID_FADE));
    const cx = x + size - 4, cy = y + 4;
    ctx.fillStyle = '#86007D';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F4B400';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 10px Poppins, system-ui, -apple-system, sans-serif';
    ctx.fillText(String(n), cx, cy + 0.5);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Prévia da seleção e ícones do guia
// ---------------------------------------------------------------------------
export function renderCharacterPreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  look: CharacterLook,
  t: number,
  animate: boolean
) {
  ctx.imageSmoothingEnabled = false;
  snapScale = Math.max(1, ctx.getTransform().a || 1);
  ctx.clearRect(0, 0, w, h);
  const ground = getSprite('ground_sidewalk');
  if (ground) {
    const off = animate ? Math.floor(t * 40) % ground.naturalWidth : 0;
    for (let x = -off; x < w; x += ground.naturalWidth) ctx.drawImage(ground, x, h - 46, ground.naturalWidth, 84);
  }
  const sheet = getRecoloredSheet(look.sheetKey, look.skin, look.shirt);
  const idx = animate ? walkFrameFor(t * 60, look) : walkCycleFor(look.sheetKey)[0] ?? 0;
  const f = getFrame(look.sheetKey, idx);
  if (!sheet || !f) return;
  const feet = h - 18;
  rect(ctx, w / 2 - f.w / 2 + 4, feet - 2, f.w - 8, 3, 'rgba(30,30,36,0.22)');
  drawFrame(ctx, look.sheetKey, idx, w / 2 - f.w / 2, feet - f.h, { source: sheet });
}

/** Tamanho lógico da foto do power-up */
export const POWER_PHOTO_W = 160;
export const POWER_PHOTO_H = 118;
let photoState: MulteiRunState | null = null;

/** Foto viva da polaroide do power-up: recorte da cena com o personagem já equipado */
export function renderPowerPhoto(ctx: CanvasRenderingContext2D, look: CharacterLook, t: number) {
  const k = ctx.canvas.width / POWER_PHOTO_W;
  if (!photoState) {
    photoState = createInitialState(300, 110);
    const car = (id: number, x: number, model: number) => ({
      id, x, w: 122, pcd: false, car: model, credential: false, reported: false, hit: false
    });
    photoState.parked = [car(1, 10, 1), car(2, 132, 0)];
  }
  const s = photoState;
  s.animT = t;
  s.walkDist = t * 80;
  s.moving = true;
  s.power = { t: 5, elapsed: 2, reduced: false };
  // braço com prótese: mostra a foto com a palma a cada passada
  s.palm = look.profile === 'braco_com' ? Math.max(0, 0.28 - (t % 1.4)) || (t === 0 ? 0.14 : 0) : 0;
  const x0 = s.playerX - 66;
  const y0 = 134;
  ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  renderMulteiRun(ctx, s, look);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export type GuideIcon =
  | 'pcd'
  | 'pothole'
  | 'hole_full'
  | 'tactile'
  | 'bridge'
  | 'crosswalk'
  | 'scooter'
  | 'person'
  | 'rider'
  | 'clock';

export function renderGuideIcon(canvas: HTMLCanvasElement | null, icon: GuideIcon) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;

  const fit = (key: string, idx: number, source?: CanvasImageSource | null) => {
    const f = getFrame(key, idx);
    if (!f) return;
    const scale = Math.min((W - 4) / f.w, (H - 4) / f.h, 1);
    const dw = f.w * scale;
    const dh = f.h * scale;
    ctx.imageSmoothingEnabled = scale < 1;
    drawFrame(ctx, key, idx, (W - dw) / 2, (H - dh) / 2, { w: dw, h: dh, source: source ?? null });
    ctx.imageSmoothingEnabled = false;
  };

  switch (icon) {
    case 'pcd':
      fit('pcd_sign', 1);
      break;
    case 'pothole':
      fit('obstacles_problem', 0);
      break;
    case 'hole_full':
      fit('obstacles_problem', 1);
      break;
    case 'tactile':
      fit('obstacles_problem', 2);
      break;
    case 'bridge':
      fit('bridge_stairs', 0);
      break;
    case 'scooter':
      fit('obstacles_problem', 4);
      break;
    case 'person':
      fit(NPC_SHEET_KEY, 0, getRecoloredSheet(NPC_SHEET_KEY, '#9A5F3A', '#C2410C'));
      break;
    case 'rider':
      fit('rider', 0);
      break;
    case 'crosswalk': {
      rect(ctx, 0, 6, W, H - 12, '#55535D');
      for (let x = 10; x < W - 6; x += 7) rect(ctx, x, 10, 4, H - 20, '#ECEAF0');
      ctx.fillStyle = '#2D6BC9';
      ctx.fillRect(0, 10, 8, H - 20);
      wheelchairGlyph(ctx, 1, H / 2 - 4, 0.75);
      break;
    }
    case 'clock':
      drawClock(ctx, W / 2, H / 2 + 2, 0.4);
      break;
    default:
      break;
  }
}
