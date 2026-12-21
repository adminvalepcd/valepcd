/**
 * Tipos, catálogos de personagens e renderizador pixel art 1:1 do Multei Run.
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

export interface MulteiRunGender {
  id: MulteiRunGenderId;
  label: string;
  hair: string;
  shirt: string;
  shorts: string;
  skin: string;
}

export interface MulteiRunProfile {
  id: MulteiRunProfileId;
  label: string;
  hint: string;
}

export type MulteiRunObstacle =
  | { type: 'pothole'; x: number; w: number; reported: boolean; covered: boolean }
  | { type: 'buraco_total'; x: number; w: number; reported: boolean; covered: boolean }
  | {
      type: 'tactile';
      subtype: 'missing' | 'broken';
      x: number;
      w: number;
      reported: boolean;
      repaired: boolean;
      penalized: boolean;
    }
  | { type: 'crosswalk'; x: number; w: number; hasRamp: boolean; reported: boolean }
  | {
      type: 'stairs';
      x: number;
      w: number;
      dir: 'up' | 'down';
      hasRamp: boolean;
      reported: boolean;
      passed: boolean;
    }
  | {
      type: 'car';
      x: number;
      w: number;
      hasCredential: boolean;
      color: string;
      reported: boolean;
    }
  | {
      type: 'pessoa_tatil';
      x: number;
      w: number;
      shirt: string;
      hair: string;
      skin: string;
      penalized: boolean;
      reported?: boolean;
    };

export interface MulteiRunTrafficCar {
  x: number;
  w: number;
  speed: number;
  color: string;
  hit: boolean;
}

export interface MulteiRunTimeBonus {
  x: number;
  lane: 0 | 1;
  collected: boolean;
}

export interface MulteiRunPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface MulteiRunEngineState {
  timeLeft: number;
  lives: number;
  score: number;
  distance: number;
  mobCount: number;
  trafCount: number;
  wrongCount: number;
  speed: number;
  scrollX: number;
  lane: 0 | 1;
  sidewalkLevel: 0 | 1;
  onStairs: boolean;
  onRamp: boolean;
  stairDir: 'up' | 'down' | null;
  stairProgress: number;
  curbTransitionTimer: number;
  invulnTimer: number;
  reportFlash: number;
  reportPendingTimer: number;
  reportPendingTarget: MulteiRunObstacle | null;
  animTime: number;
  stepAccum: number;
  obstacles: MulteiRunObstacle[];
  traffic: MulteiRunTrafficCar[];
  bonuses: MulteiRunTimeBonus[];
  popups: MulteiRunPopup[];
  spawnTimer: number;
  trafficTimer: number;
  bonusTimer: number;
}

export const MULTEI_RUN_GENDERS: readonly MulteiRunGender[] = [
  { id: 'masculino', label: 'Masculino', hair: '#2E1E16', shirt: '#6B0F6C', shorts: '#323042', skin: '#E0AC84' },
  { id: 'feminino', label: 'Feminino', hair: '#4A2618', shirt: '#A81C8E', shorts: '#2C3E50', skin: '#D49A71' },
  { id: 'neutro', label: 'Neutro', hair: '#24242E', shirt: '#0F766E', shorts: '#3B3750', skin: '#C6865A' }
];

export const MULTEI_RUN_PROFILES: readonly MulteiRunProfile[] = [
  {
    id: 'cadeira_rodas',
    label: 'Cadeira de rodas',
    hint: 'Contorna escadas pela rua; sobe rampas com barras (-40% subindo / +10% descendo). Retorno pela rampa azul não reduz velocidade.'
  },
  {
    id: 'protese_perna',
    label: 'Prótese na perna',
    hint: '10% mais lento no geral e 40% mais lento nas escadas.'
  },
  {
    id: 'muleta',
    label: 'Amputado(a) de perna com muleta',
    hint: '20% mais lento no geral e mais 20% nas escadas.'
  },
  {
    id: 'nanismo',
    label: 'Nanismo',
    hint: '20% mais lento no geral e mais 20% nas escadas.'
  },
  {
    id: 'baixa_visao',
    label: 'Baixa visão',
    hint: '40% mais lento nas escadas; falha no piso tátil sem registro tira -15 pts / -3s.'
  },
  {
    id: 'braco_sem',
    label: 'Amputado(a) de braço sem prótese',
    hint: 'Leva mais tempo para registrar no Multei.'
  },
  {
    id: 'braco_com',
    label: 'Amputado(a) de braço com prótese',
    hint: 'Leva mais tempo para registrar no Multei.'
  },
  {
    id: 'deficiencia_oculta',
    label: 'Deficiência oculta',
    hint: 'Cordão verde e amarelo de girassol no pescoço — nem toda deficiência é visível. Leva mais tempo para registrar no Multei.'
  }
];

export function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function drawCharacterSprite(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  footY: number,
  scale: number,
  gender: MulteiRunGender,
  profile: MulteiRunProfile,
  t: number,
  reporting: boolean
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const isDwarf = profile.id === 'nanismo';
  const isWheelchair = profile.id === 'cadeira_rodas';
  const bodyH = isDwarf ? 9 : 12;
  const legH = isDwarf ? 5 : 8;
  const bob = Math.sin(t * 10) * (isWheelchair ? 0.4 : 0.8);
  const legSwing = Math.sin(t * 10) * 2.2;
  const s = scale;
  const ox = Math.round(centerX);
  const oy = Math.round(footY);

  const pr = (gx: number, gy: number, gw: number, gh: number, c: string) => {
    pxRect(ctx, ox + gx * s, oy + gy * s, gw * s, gh * s, c);
  };

  pr(-6, -1, 12, 2, 'rgba(30,30,36,0.22)');
  const headBottom = -legH - bodyH + bob;

  if (isWheelchair) {
    pr(-8, -11, 10, 10, '#1E1E24');
    pr(-6, -9, 6, 6, '#B8C4D4');
    pr(-4, -7, 2, 2, '#1E1E24');
    pr(4, -4, 4, 4, '#1E1E24');
    pr(5, -3, 2, 2, '#B8C4D4');
    pr(-4, -10, 10, 2, '#0057B8');
    pr(-5, -18, 2, 9, '#0057B8');
    pr(0, -11, 6, 3, gender.shorts);
    pr(4, -9, 2, 5, gender.shorts);
    pr(4, -4, 4, 2, '#1E1E24');
    pr(-3, -20 + bob, 7, 10, gender.shirt);
    pr(-3, -27 + bob, 7, 7, gender.skin);
    pr(-4, -29 + bob, 9, 3, gender.hair);
    if (gender.id === 'feminino') pr(-5, -27 + bob, 2, 6, gender.hair);
    pr(2, -25 + bob, 1, 1, '#1E1E24');
    if (reporting) {
      pr(4, -18 + bob, 4, 2, gender.skin);
      pr(8, -22 + bob, 3, 5, '#1E1E24');
      pr(9, -21 + bob, 1, 3, '#F4B400');
    } else {
      pr(-1, -16 + bob, 5, 2, gender.skin);
    }
  } else {
    if (profile.id === 'muleta') {
      pr(-3, -legH, 3, legH, gender.shorts);
      pr(-3, -2, 4, 2, '#1E1E24');
      pr(4, -legH - bodyH + 3 + bob, 2, legH + bodyH - 3 - bob, '#6E7A8A');
      pr(3, -legH - bodyH + 3 + bob, 4, 2, '#1E1E24');
      pr(3, -2, 4, 2, '#1E1E24');
    } else if (profile.id === 'protese_perna') {
      pr(-3, -legH + legSwing * 0.4, 3, legH, gender.shorts);
      pr(-3, -2 + legSwing * 0.4, 4, 2, '#1E1E24');
      pr(1, -legH - legSwing * 0.4, 3, 3, gender.shorts);
      pr(2, -legH + 3 - legSwing * 0.4, 2, legH - 4, '#94A3B8');
      pr(1, -2 - legSwing * 0.4, 4, 2, '#475569');
    } else {
      pr(-3, -legH + legSwing * 0.5, 3, legH, gender.shorts);
      pr(-3, -2 + legSwing * 0.5, 4, 2, '#1E1E24');
      pr(1, -legH - legSwing * 0.5, 3, legH, gender.shorts);
      pr(1, -2 - legSwing * 0.5, 4, 2, '#1E1E24');
    }

    pr(-4, headBottom, 8, bodyH, gender.shirt);

    if (profile.id === 'deficiencia_oculta') {
      pr(-3, headBottom, 1, 2, '#16A34A');
      pr(2, headBottom, 1, 2, '#16A34A');
      pr(-2, headBottom + 2, 1, 2, '#16A34A');
      pr(1, headBottom + 2, 1, 2, '#16A34A');
      pr(-1, headBottom + 4, 2, 2, '#16A34A');
      pr(-3, headBottom + 1, 1, 1, '#F4B400');
      pr(2, headBottom + 1, 1, 1, '#F4B400');
      pr(-2, headBottom + 3, 1, 1, '#F4B400');
      pr(1, headBottom + 3, 1, 1, '#F4B400');
      pr(-1, headBottom + 6, 3, 3, '#FFFFFF');
      pr(0, headBottom + 6, 1, 2, '#F4B400');
      pr(0, headBottom + 7, 1, 1, '#5C3A1A');
    }

    pr(-4, headBottom - 7, 8, 7, gender.skin);
    pr(-5, headBottom - 9, 10, 3, gender.hair);
    if (gender.id === 'feminino') pr(-6, headBottom - 7, 2, 6, gender.hair);
    else if (gender.id === 'neutro') pr(-5, headBottom - 8, 3, 2, gender.hair);
    pr(2, headBottom - 5, 1, 1, '#1E1E24');

    if (reporting) {
      pr(4, headBottom + 2, 4, 2, profile.id === 'braco_com' ? '#94A3B8' : gender.skin);
      pr(8, headBottom - 2, 3, 5, '#1E1E24');
      pr(9, headBottom - 1, 1, 3, '#F4B400');
    } else if (profile.id === 'braco_sem') {
      pr(-5, headBottom + 1, 2, 3, gender.shirt);
    } else if (profile.id === 'braco_com') {
      pr(-5, headBottom + 1, 2, 3, gender.shirt);
      pr(4, headBottom + 2, 3, 2, '#94A3B8');
      pr(6, headBottom + 2, 2, 2, '#475569');
    } else if (profile.id === 'baixa_visao') {
      pr(4, headBottom + 2, 3, 2, gender.skin);
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = Math.max(2, s * 1.15);
      ctx.beginPath();
      ctx.moveTo(ox + 6.5 * s, oy + (headBottom + 3) * s);
      ctx.lineTo(ox + 15.5 * s, oy + -0.5 * s);
      ctx.stroke();
    } else {
      pr(4, headBottom + 2, 3, 5, gender.skin);
    }
  }
  ctx.restore();
}

export function drawPcdBadge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  pxRect(ctx, x, y, w, h, '#0057B8');
  pxRect(ctx, x, y, w, 1, '#FFFFFF');
  pxRect(ctx, x, y + h - 1, w, 1, '#FFFFFF');
  pxRect(ctx, x, y, 1, h, '#FFFFFF');
  pxRect(ctx, x + w - 1, y, 1, h, '#FFFFFF');
  const cx = Math.round(x + w * 0.44);
  const cy = Math.round(y + h * 0.35);
  pxRect(ctx, cx, cy - 1, 2, 2, '#FFFFFF');
  pxRect(ctx, cx, cy + 1, 2, 3, '#FFFFFF');
  pxRect(ctx, cx, cy + 3, 4, 2, '#FFFFFF');
  pxRect(ctx, cx - 2, cy + 3, 2, 3, '#FFFFFF');
}

export function drawClockIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, pulse: number) {
  const r = Math.round(13 + pulse * 1.5);
  ctx.fillStyle = `rgba(244, 180, 0, ${0.25 + pulse * 0.2})`;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fill();
  pxRect(ctx, cx - 4, cy - r - 4, 8, 4, '#6B0F6C');
  pxRect(ctx, cx - 2, cy - r - 6, 4, 2, '#F4B400');
  pxRect(ctx, cx - 10, cy - 10, 20, 20, '#F4B400');
  pxRect(ctx, cx - 8, cy - 12, 16, 24, '#F4B400');
  pxRect(ctx, cx - 12, cy - 8, 24, 16, '#F4B400');
  pxRect(ctx, cx - 8, cy - 8, 16, 16, '#FFFFFF');
  pxRect(ctx, cx - 6, cy - 10, 12, 20, '#FFFFFF');
  pxRect(ctx, cx - 10, cy - 6, 20, 12, '#FFFFFF');
  pxRect(ctx, cx - 1, cy - 6, 2, 7, '#6B0F6C');
  pxRect(ctx, cx, cy - 1, 5, 2, '#16A34A');
  pxRect(ctx, cx - 1, cy - 1, 2, 2, '#1E1E24');
}

export function renderHomeHeroCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  pxRect(ctx, 0, 0, 320, 86, '#9CCBFF');
  pxRect(ctx, 28, 16, 36, 10, '#FFFFFF');
  pxRect(ctx, 36, 10, 20, 8, '#FFFFFF');
  pxRect(ctx, 224, 20, 42, 10, '#FFFFFF');
  pxRect(ctx, 234, 14, 22, 8, '#FFFFFF');

  // Camada distante (silhuetas lavanda)
  pxRect(ctx, 12, 8, 44, 78, '#C8B8DA');
  pxRect(ctx, 88, 14, 52, 72, '#C8B8DA');
  pxRect(ctx, 168, 6, 48, 80, '#C8B8DA');
  pxRect(ctx, 244, 12, 56, 74, '#C8B8DA');

  // Camada intermediária (roxo suave com janelas)
  const midBuildings = [
    { x: 0, y: 26, w: 58 },
    { x: 60, y: 20, w: 52 },
    { x: 118, y: 30, w: 62 },
    { x: 186, y: 22, w: 58 },
    { x: 250, y: 28, w: 70 }
  ];
  for (let m = 0; m < midBuildings.length; m++) {
    const mb = midBuildings[m]!;
    pxRect(ctx, mb.x, mb.y, mb.w, 86 - mb.y, m % 2 === 0 ? '#D9C8E6' : '#CFBBE0');
    for (let my = mb.y + 8; my < 74; my += 12) {
      for (let mx = mb.x + 8; mx < mb.x + mb.w - 10; mx += 14) {
        pxRect(ctx, mx, my, 6, 6, (mx + my) % 3 === 0 ? '#FDE68A' : '#EFE0F2');
      }
    }
  }

  // Camada próxima (alinhada exatamente à calçada em y = 86)
  pxRect(ctx, 0, 38, 64, 48, '#EFE0F2');
  pxRect(ctx, 64, 28, 56, 58, '#E4D2EA');
  pxRect(ctx, 120, 44, 72, 42, '#EFE0F2');
  pxRect(ctx, 192, 32, 60, 54, '#E4D2EA');
  pxRect(ctx, 252, 40, 68, 46, '#EFE0F2');

  // Toldos e portas na camada próxima
  pxRect(ctx, 8, 68, 28, 5, '#6B0F6C');
  pxRect(ctx, 14, 73, 14, 13, '#4A094B');
  pxRect(ctx, 74, 68, 30, 5, '#F4B400');
  pxRect(ctx, 82, 73, 14, 13, '#6B0F6C');
  pxRect(ctx, 134, 68, 32, 5, '#6B0F6C');
  pxRect(ctx, 142, 73, 16, 13, '#4A094B');
  pxRect(ctx, 204, 68, 30, 5, '#F4B400');
  pxRect(ctx, 212, 73, 14, 13, '#6B0F6C');
  pxRect(ctx, 264, 68, 32, 5, '#6B0F6C');
  pxRect(ctx, 272, 73, 14, 13, '#4A094B');

  const wxList = [10, 28, 46, 74, 96, 134, 156, 174, 204, 226, 266, 288];
  for (let i = 0; i < wxList.length; i++) {
    const wx = wxList[i]!;
    pxRect(ctx, wx, 48, 10, 8, i % 3 === 0 ? '#FDE68A' : '#FFFFFF');
    pxRect(ctx, wx, 58, 10, 6, '#FFFFFF');
  }

  pxRect(ctx, 0, 86, 320, 32, '#E7E1EC');
  for (let tx = 0; tx < 320; tx += 32) {
    pxRect(ctx, tx, 86, 2, 32, '#CFC6DB');
  }

  pxRect(ctx, 0, 100, 320, 10, '#F4B400');
  for (let gx = 0; gx < 320; gx += 16) {
    pxRect(ctx, gx + 2, 102, 12, 2, '#B45309');
    pxRect(ctx, gx + 2, 106, 12, 2, '#B45309');
  }
  drawPcdBadge(ctx, 132, 98, 34, 20);
  pxRect(ctx, 0, 114, 320, 4, '#B8AEC6');

  pxRect(ctx, 0, 118, 320, 42, '#363640');
  for (let sy = 122; sy < 158; sy += 10) {
    pxRect(ctx, 132, sy, 34, 5, '#F8FAFC');
  }
  for (let dx = 0; dx < 320; dx += 48) {
    if (dx < 118 || dx > 168) {
      pxRect(ctx, dx, 138, 24, 4, '#F4B400');
    }
  }

  pxRect(ctx, 212, 118, 86, 24, 'rgba(0, 87, 184, 0.35)');
  pxRect(ctx, 218, 104, 74, 20, '#6B0F6C');
  pxRect(ctx, 228, 92, 54, 14, '#6B0F6C');
  pxRect(ctx, 234, 95, 42, 9, '#CBE7FF');
  drawPcdBadge(ctx, 246, 94, 18, 11);
  pxRect(ctx, 228, 121, 12, 9, '#1E1E24');
  pxRect(ctx, 270, 121, 12, 9, '#1E1E24');

  drawCharacterSprite(ctx, 56, 108, 2.1, MULTEI_RUN_GENDERS[1]!, MULTEI_RUN_PROFILES[0]!, 0.2, true);
  drawCharacterSprite(ctx, 106, 108, 2.1, MULTEI_RUN_GENDERS[0]!, MULTEI_RUN_PROFILES[4]!, 0.8, false);
}

export function renderSelectPreviewCanvas(
  canvas: HTMLCanvasElement | null,
  gender: MulteiRunGender,
  profile: MulteiRunProfile
) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawCharacterSprite(ctx, 60, 108, 3, gender, profile, 0, false);
}

export interface InstructionIconCanvases {
  cred: HTMLCanvasElement | null;
  ramp: HTMLCanvasElement | null;
  stairsRamp: HTMLCanvasElement | null;
  pothole: HTMLCanvasElement | null;
  fullPothole: HTMLCanvasElement | null;
  tactile: HTMLCanvasElement | null;
  pessoaTatil: HTMLCanvasElement | null;
  clock: HTMLCanvasElement | null;
}

export function renderInstructionIconCanvases(canvases: InstructionIconCanvases) {
  if (canvases.cred) {
    const x2 = canvases.cred.getContext('2d');
    if (x2) {
      x2.clearRect(0, 0, 36, 36);
      drawPcdBadge(x2, 8, 8, 20, 20);
    }
  }
  if (canvases.ramp) {
    const x3 = canvases.ramp.getContext('2d');
    if (x3) {
      x3.clearRect(0, 0, 36, 36);
      drawPcdBadge(x3, 2, 10, 15, 16);
      pxRect(x3, 19, 10, 15, 16, '#D92D20');
      x3.strokeStyle = '#FFFFFF';
      x3.lineWidth = 2.5;
      x3.beginPath();
      x3.moveTo(22, 13);
      x3.lineTo(31, 23);
      x3.moveTo(31, 13);
      x3.lineTo(22, 23);
      x3.stroke();
    }
  }
  if (canvases.stairsRamp) {
    const xsr = canvases.stairsRamp.getContext('2d');
    if (xsr) {
      xsr.clearRect(0, 0, 36, 36);
      // Esquerda: escada sem rampa + alerta !
      pxRect(xsr, 2, 24, 5, 8, '#A59AB5');
      pxRect(xsr, 7, 19, 5, 13, '#8F84A3');
      pxRect(xsr, 12, 14, 5, 18, '#A59AB5');
      pxRect(xsr, 5, 3, 9, 8, '#F4B400');
      xsr.fillStyle = '#1E1E24';
      xsr.font = 'bold 8px sans-serif';
      xsr.fillText('!', 8, 10);

      // Direita: rampa acessível com barras duplas (corrimão)
      xsr.fillStyle = '#CBD5E1';
      xsr.beginPath();
      xsr.moveTo(19, 28);
      xsr.lineTo(34, 17);
      xsr.lineTo(34, 32);
      xsr.lineTo(19, 32);
      xsr.closePath();
      xsr.fill();
      pxRect(xsr, 20, 17, 2, 11, '#334155');
      pxRect(xsr, 32, 8, 2, 11, '#334155');
      xsr.strokeStyle = '#0057B8';
      xsr.lineWidth = 2.2;
      xsr.beginPath();
      xsr.moveTo(19, 17);
      xsr.lineTo(34, 7);
      xsr.stroke();
      xsr.strokeStyle = '#475569';
      xsr.lineWidth = 1.6;
      xsr.beginPath();
      xsr.moveTo(19, 22);
      xsr.lineTo(34, 12);
      xsr.stroke();
    }
  }
  if (canvases.pothole) {
    const x4 = canvases.pothole.getContext('2d');
    if (x4) {
      x4.clearRect(0, 0, 36, 36);
      pxRect(x4, 4, 16, 28, 12, '#8B5A2B');
      pxRect(x4, 4, 20, 28, 2, '#5C3A1A');
      pxRect(x4, 10, 17, 2, 10, '#5C3A1A');
      pxRect(x4, 24, 17, 2, 10, '#5C3A1A');
      pxRect(x4, 13, 6, 10, 7, '#1E1E24');
      pxRect(x4, 15, 8, 6, 3, '#F4B400');
    }
  }
  if (canvases.fullPothole) {
    const x4b = canvases.fullPothole.getContext('2d');
    if (x4b) {
      x4b.clearRect(0, 0, 36, 36);
      pxRect(x4b, 2, 4, 32, 28, '#E7E1EC');
      pxRect(x4b, 6, 4, 12, 28, '#1E1E24');
      pxRect(x4b, 8, 6, 8, 24, '#0A0A0D');
      pxRect(x4b, 3, 5, 4, 4, '#F97316');
      pxRect(x4b, 3, 27, 4, 4, '#F97316');
      pxRect(x4b, 20, 6, 13, 24, '#D6C7B2');
      pxRect(x4b, 21, 9, 11, 4, '#F97316');
      pxRect(x4b, 24, 9, 3, 4, '#FFFFFF');
      pxRect(x4b, 22, 18, 5, 3, '#B45309');
      pxRect(x4b, 22, 23, 9, 7, '#0F766E');
      x4b.fillStyle = '#FFFFFF';
      x4b.font = 'bold 8px sans-serif';
      x4b.fillText('✓', 24, 29);
    }
  }
  if (canvases.tactile) {
    const x5 = canvases.tactile.getContext('2d');
    if (x5) {
      x5.clearRect(0, 0, 36, 36);
      pxRect(x5, 2, 11, 15, 14, '#F4B400');
      pxRect(x5, 4, 13, 11, 2, '#B45309');
      pxRect(x5, 4, 17, 11, 2, '#B45309');
      pxRect(x5, 4, 21, 11, 2, '#B45309');
      pxRect(x5, 19, 11, 15, 14, '#D6CEE0');
      pxRect(x5, 20, 12, 6, 5, '#F4B400');
      pxRect(x5, 27, 19, 6, 5, '#F4B400');
      x5.strokeStyle = '#D92D20';
      x5.lineWidth = 2;
      x5.strokeRect(20, 12, 13, 12);
    }
  }
  if (canvases.clock) {
    const x6 = canvases.clock.getContext('2d');
    if (x6) {
      x6.clearRect(0, 0, 36, 36);
      drawClockIcon(x6, 18, 19, 0.3);
    }
  }
  if (canvases.pessoaTatil) {
    const x7 = canvases.pessoaTatil.getContext('2d');
    if (x7) {
      x7.clearRect(0, 0, 36, 36);
      pxRect(x7, 2, 22, 32, 9, '#F4B400');
      pxRect(x7, 4, 24, 28, 2, '#B45309');
      pxRect(x7, 4, 28, 28, 1, '#B45309');
      pxRect(x7, 13, 19, 4, 8, '#334155');
      pxRect(x7, 19, 19, 4, 8, '#334155');
      pxRect(x7, 12, 26, 5, 2, '#1E1E24');
      pxRect(x7, 19, 26, 5, 2, '#1E1E24');
      pxRect(x7, 13, 11, 10, 8, '#0D9488');
      pxRect(x7, 14, 5, 8, 6, '#D49A71');
      pxRect(x7, 13, 3, 10, 3, '#2E1E16');
      pxRect(x7, 23, 13, 3, 5, '#1E1E24');
      pxRect(x7, 24, 14, 1, 3, '#93C5FD');
    }
  }
}

export function renderMulteiRunFrame(
  gCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: MulteiRunEngineState,
  gender: MulteiRunGender,
  profile: MulteiRunProfile
) {
  gCtx.imageSmoothingEnabled = false;
  pxRect(gCtx, 0, 0, w, h, '#9CCBFF');

  const levelShift = state.sidewalkLevel === 1 ? -14 : 0;
  const sidewalkTop = Math.round(h * 0.44) + levelShift;
  const sidewalkBottom = Math.round(h * 0.62) + levelShift;
  const roadTop = Math.round(h * 0.62);
  const roadBottom = h;
  const skyBase = sidewalkTop;

  // 1. Camada distante (0.15x)
  const farW = 96;
  const farOff = Math.floor(state.scrollX * 0.15) % farW;
  for (let fx = -farOff; fx < w + farW; fx += farW) {
    const fIdx = Math.floor((fx + state.scrollX * 0.15) / farW);
    const fh = 108 + ((Math.abs(fIdx * 23) % 4) * 20);
    pxRect(gCtx, fx, skyBase - fh, farW - 6, fh, fIdx % 2 === 0 ? '#C8B8DA' : '#BFAAD4');
    pxRect(gCtx, fx + 10, skyBase - fh - 6, farW - 26, 6, '#B49EC9');
  }

  // 2. Camada intermediária (0.35x)
  const midW = 84;
  const midOff = Math.floor(state.scrollX * 0.35) % midW;
  for (let mx = -midOff; mx < w + midW; mx += midW) {
    const mIdx = Math.floor((mx + state.scrollX * 0.35) / midW);
    const mh = 78 + ((Math.abs(mIdx * 31) % 3) * 24);
    pxRect(gCtx, mx, skyBase - mh, midW - 8, mh, mIdx % 2 === 0 ? '#D9C8E6' : '#CEB9E0');
    for (let mwy = skyBase - mh + 10; mwy < skyBase - 14; mwy += 16) {
      for (let mwx = mx + 10; mwx < mx + midW - 18; mwx += 16) {
        const lit = (mIdx + mwy + mwx) % 5 === 0;
        pxRect(gCtx, mwx, mwy, 8, 8, lit ? '#FDE68A' : '#EFE0F2');
      }
    }
  }

  // 3. Camada próxima (0.60x)
  const nearW = 102;
  const nearOff = Math.floor(state.scrollX * 0.6) % nearW;
  for (let bx = -nearOff; bx < w + nearW; bx += nearW) {
    const idx = Math.floor((bx + state.scrollX * 0.6) / nearW);
    const bh = 58 + ((Math.abs(idx * 37) % 3) * 22);
    const facadeColor = idx % 2 === 0 ? '#EFE0F2' : '#E5D3EB';
    pxRect(gCtx, bx, skyBase - bh, nearW - 8, bh, facadeColor);
    pxRect(gCtx, bx, skyBase - bh, nearW - 8, 4, '#6B0F6C');

    for (let wy = skyBase - bh + 12; wy < skyBase - 28; wy += 16) {
      pxRect(gCtx, bx + 12, wy, 12, 10, '#FFFFFF');
      pxRect(gCtx, bx + 36, wy, 12, 10, idx % 3 === 0 ? '#FDE68A' : '#FFFFFF');
      pxRect(gCtx, bx + 60, wy, 12, 10, '#FFFFFF');
    }

    const awningColor = idx % 2 === 0 ? '#6B0F6C' : '#F4B400';
    pxRect(gCtx, bx + 10, skyBase - 24, nearW - 28, 6, awningColor);
    pxRect(gCtx, bx + 18, skyBase - 18, 18, 18, '#4A094B');
    pxRect(gCtx, bx + 31, skyBase - 10, 3, 3, '#F4B400');
    pxRect(gCtx, bx + 46, skyBase - 16, 26, 12, '#CBE7FF');
  }

  pxRect(gCtx, 0, sidewalkTop, w, sidewalkBottom - sidewalkTop, '#E7E1EC');
  const tileOff = Math.floor(state.scrollX) % 40;
  for (let tx = -tileOff; tx < w + 40; tx += 40) {
    pxRect(gCtx, tx, sidewalkTop, 2, sidewalkBottom - sidewalkTop, '#CFC6DB');
  }

  const tactileH = 14;
  const tactileY = sidewalkBottom - 26;
  pxRect(gCtx, 0, tactileY, w, tactileH, '#F4B400');
  pxRect(gCtx, 0, tactileY, w, 1, '#D97706');
  pxRect(gCtx, 0, tactileY + tactileH - 1, w, 1, '#B45309');
  for (let gx = -tileOff; gx < w + 40; gx += 20) {
    pxRect(gCtx, gx + 2, tactileY + 3, 14, 2, '#B45309');
    pxRect(gCtx, gx + 2, tactileY + 7, 14, 2, '#B45309');
    pxRect(gCtx, gx + 2, tactileY + 11, 14, 1, '#B45309');
  }
  pxRect(gCtx, 0, sidewalkBottom - 6, w, 6, '#B8AEC6');

  pxRect(gCtx, 0, roadTop, w, roadBottom - roadTop, '#363640');
  const dashY = roadTop + Math.round((roadBottom - roadTop) * 0.48);
  const dashOff = Math.floor(state.scrollX) % 64;
  for (let dx = -dashOff; dx < w + 64; dx += 64) {
    pxRect(gCtx, dx, dashY, 34, 5, '#F4B400');
  }

  const playerX = Math.max(85, Math.round(w * 0.2));

  for (let i = 0; i < state.obstacles.length; i++) {
    const ob = state.obstacles[i]!;
    if (ob.type === 'pothole') {
      const py = sidewalkTop + 14;
      if (ob.covered) {
        pxRect(gCtx, ob.x - 4, py - 2, ob.w + 8, 28, '#8B5A2B');
        pxRect(gCtx, ob.x - 4, py + 7, ob.w + 8, 2, '#5C3A1A');
        pxRect(gCtx, ob.x - 4, py + 17, ob.w + 8, 2, '#5C3A1A');
      } else {
        pxRect(gCtx, ob.x, py, ob.w, 24, '#1E1E24');
        pxRect(gCtx, ob.x + 6, py + 6, ob.w - 12, 12, '#0A0A0D');
      }
    } else if (ob.type === 'buraco_total') {
      const fullH = sidewalkBottom - sidewalkTop;
      if (ob.covered) {
        pxRect(gCtx, ob.x - 4, sidewalkTop, ob.w + 8, fullH, '#D6C7B2');
        pxRect(gCtx, ob.x - 4, sidewalkTop + 2, ob.w + 8, 5, '#F97316');
        pxRect(gCtx, ob.x - 4, sidewalkBottom - 7, ob.w + 8, 5, '#F97316');
        for (let tz = ob.x; tz < ob.x + ob.w; tz += 16) {
          pxRect(gCtx, tz, sidewalkTop + 2, 8, 5, '#FFFFFF');
          pxRect(gCtx, tz, sidewalkBottom - 7, 8, 5, '#FFFFFF');
        }
        pxRect(gCtx, ob.x + 8, sidewalkTop + 14, 18, 12, '#B45309');
        pxRect(gCtx, ob.x + 36, sidewalkTop + 18, 26, 16, '#0F766E');
        gCtx.fillStyle = '#FFFFFF';
        gCtx.font = 'bold 9px sans-serif';
        gCtx.textAlign = 'center';
        gCtx.fillText('OBRA', ob.x + 49, sidewalkTop + 29);
        gCtx.textAlign = 'left';
      } else {
        pxRect(gCtx, ob.x, sidewalkTop, ob.w, fullH, '#1E1E24');
        pxRect(gCtx, ob.x + 6, sidewalkTop + 4, ob.w - 12, fullH - 8, '#0A0A0D');
        pxRect(gCtx, ob.x - 6, sidewalkTop + 2, 8, 8, '#F97316');
        pxRect(gCtx, ob.x - 6, sidewalkBottom - 10, 8, 8, '#F97316');
        pxRect(gCtx, ob.x + ob.w / 2 - 10, sidewalkTop - 18, 20, 14, '#D92D20');
        gCtx.fillStyle = '#FFFFFF';
        gCtx.font = 'bold 11px sans-serif';
        gCtx.fillText('!', ob.x + ob.w / 2 - 2, sidewalkTop - 7);
      }
    } else if (ob.type === 'pessoa_tatil') {
      const ptx = Math.round(ob.x + ob.w * 0.5);
      const pty = tactileY + tactileH - 2;
      const ps = 2.2;
      pxRect(gCtx, ptx - 8 * ps, pty - 2 * ps, 16 * ps, 3 * ps, 'rgba(30,30,36,0.22)');
      pxRect(gCtx, ptx - 4 * ps, pty - 8 * ps, 3 * ps, 8 * ps, '#334155');
      pxRect(gCtx, ptx + 1 * ps, pty - 8 * ps, 3 * ps, 8 * ps, '#334155');
      pxRect(gCtx, ptx - 5 * ps, pty - 2 * ps, 4 * ps, 2 * ps, '#1E1E24');
      pxRect(gCtx, ptx + 1 * ps, pty - 2 * ps, 4 * ps, 2 * ps, '#1E1E24');
      pxRect(gCtx, ptx - 5 * ps, pty - 18 * ps, 10 * ps, 10 * ps, ob.shirt);
      pxRect(gCtx, ptx - 4 * ps, pty - 25 * ps, 8 * ps, 7 * ps, ob.skin);
      pxRect(gCtx, ptx - 5 * ps, pty - 27 * ps, 10 * ps, 3 * ps, ob.hair);
      pxRect(gCtx, ptx - 2 * ps, pty - 22 * ps, 1 * ps, 1 * ps, '#1E1E24');
      pxRect(gCtx, ptx + 2 * ps, pty - 22 * ps, 1 * ps, 1 * ps, '#1E1E24');
      pxRect(gCtx, ptx + 5 * ps, pty - 15 * ps, 3 * ps, 5 * ps, '#1E1E24');
      pxRect(gCtx, ptx + 6 * ps, pty - 14 * ps, 1 * ps, 3 * ps, '#93C5FD');
      pxRect(gCtx, ptx - 22, pty - 34 * ps, 44, 13, '#6B0F6C');
      gCtx.fillStyle = '#FFFFFF';
      gCtx.font = 'bold 9px sans-serif';
      gCtx.textAlign = 'center';
      gCtx.fillText('DESVIE', ptx, pty - 34 * ps + 10);
      gCtx.textAlign = 'left';
    } else if (ob.type === 'tactile') {
      if (!ob.repaired) {
        pxRect(gCtx, ob.x, tactileY, ob.w, tactileH, '#CFC6DB');
        if (ob.subtype === 'missing') {
          gCtx.save();
          gCtx.strokeStyle = '#D92D20';
          gCtx.lineWidth = 2;
          gCtx.setLineDash([4, 3]);
          gCtx.strokeRect(ob.x + 1, tactileY + 1, ob.w - 2, tactileH - 2);
          gCtx.restore();
        } else {
          pxRect(gCtx, ob.x + 4, tactileY + 2, 16, 5, '#F4B400');
          pxRect(gCtx, ob.x + 26, tactileY + 7, 14, 5, '#F4B400');
          pxRect(gCtx, ob.x + 48, tactileY + 2, 14, 6, '#F4B400');
        }
        pxRect(gCtx, ob.x + ob.w / 2 - 10, tactileY - 18, 20, 14, '#D92D20');
        gCtx.fillStyle = '#FFFFFF';
        gCtx.font = 'bold 11px sans-serif';
        gCtx.fillText('!', ob.x + ob.w / 2 - 2, tactileY - 7);
      }
    } else if (ob.type === 'crosswalk') {
      for (let sy = roadTop + 8; sy < roadBottom - 8; sy += 18) {
        pxRect(gCtx, ob.x + 6, sy, ob.w - 12, 10, '#F8FAFC');
      }
      if (ob.hasRamp) {
        drawPcdBadge(gCtx, ob.x + 12, sidewalkBottom - 26, 42, 24);
      } else {
        pxRect(gCtx, ob.x + 12, sidewalkBottom - 26, 42, 24, ob.reported ? '#0F766E' : '#D92D20');
        gCtx.strokeStyle = '#FFFFFF';
        gCtx.lineWidth = 4;
        gCtx.beginPath();
        gCtx.moveTo(ob.x + 22, sidewalkBottom - 22);
        gCtx.lineTo(ob.x + 44, sidewalkBottom - 6);
        gCtx.moveTo(ob.x + 44, sidewalkBottom - 22);
        gCtx.lineTo(ob.x + 22, sidewalkBottom - 6);
        gCtx.stroke();
      }
    } else if (ob.type === 'stairs') {
      if (ob.hasRamp) {
        const isOn = state.onRamp && state.lane === 0 && playerX >= ob.x && playerX <= ob.x + ob.w;
        const yLeft = ob.dir === 'up' ? sidewalkTop + 10 : sidewalkTop - 10;
        const yRight = ob.dir === 'up' ? sidewalkTop - 10 : sidewalkTop + 10;
        const slopeY = (frac: number) => Math.round(yLeft + (yRight - yLeft) * frac);

        // Superfície inclinada da rampa acessível
        gCtx.save();
        gCtx.fillStyle = isOn ? '#BAE6FD' : '#CBD5E1';
        gCtx.beginPath();
        gCtx.moveTo(Math.round(ob.x), yLeft);
        gCtx.lineTo(Math.round(ob.x + ob.w), yRight);
        gCtx.lineTo(Math.round(ob.x + ob.w), sidewalkBottom);
        gCtx.lineTo(Math.round(ob.x), sidewalkBottom);
        gCtx.closePath();
        gCtx.fill();

        // Faixa lateral / piso antiderrapante da rampa
        gCtx.strokeStyle = '#0284C7';
        gCtx.lineWidth = 3;
        gCtx.beginPath();
        gCtx.moveTo(Math.round(ob.x), yLeft + 2);
        gCtx.lineTo(Math.round(ob.x + ob.w), yRight + 2);
        gCtx.stroke();

        // Pilares verticais das barras (corrimão)
        const postFracs = [0.06, 0.36, 0.66, 0.94];
        for (let pf = 0; pf < postFracs.length; pf++) {
          const frac = postFracs[pf]!;
          const px = Math.round(ob.x + ob.w * frac);
          const py = slopeY(frac);
          pxRect(gCtx, px - 1, py - 18, 3, 20, '#334155');
          pxRect(gCtx, px, py - 18, 1, 18, '#E2E8F0');
        }

        // Barra dupla (corrimão duplo NBR 9050)
        gCtx.strokeStyle = '#475569';
        gCtx.lineWidth = 2.5;
        gCtx.beginPath();
        gCtx.moveTo(Math.round(ob.x + 2), yLeft - 10);
        gCtx.lineTo(Math.round(ob.x + ob.w - 2), yRight - 10);
        gCtx.stroke();

        gCtx.strokeStyle = '#0057B8';
        gCtx.lineWidth = 3.5;
        gCtx.beginPath();
        gCtx.moveTo(Math.round(ob.x + 2), yLeft - 18);
        gCtx.lineTo(Math.round(ob.x + ob.w - 2), yRight - 18);
        gCtx.stroke();

        gCtx.strokeStyle = '#E0F2FE';
        gCtx.lineWidth = 1;
        gCtx.beginPath();
        gCtx.moveTo(Math.round(ob.x + 2), yLeft - 19);
        gCtx.lineTo(Math.round(ob.x + ob.w - 2), yRight - 19);
        gCtx.stroke();
        gCtx.restore();

        // Selo azul de acessibilidade na face da rampa
        drawPcdBadge(gCtx, Math.round(ob.x + ob.w / 2 - 9), sidewalkBottom - 20, 18, 14);
      } else {
        const steps = 5;
        const sw = ob.w / steps;
        const isOn = state.onStairs && state.lane === 0 && playerX >= ob.x && playerX <= ob.x + ob.w;
        for (let st = 0; st < steps; st++) {
          const stepH = ob.dir === 'up' ? (st + 1) * 4 : (steps - st) * 4;
          const sc = isOn
            ? st % 2 === 0
              ? '#C084FC'
              : '#A855F7'
            : st % 2 === 0
              ? '#A59AB5'
              : '#8F84A3';
          pxRect(
            gCtx,
            ob.x + st * sw,
            sidewalkTop + 10 - stepH,
            sw + 1,
            sidewalkBottom - sidewalkTop + stepH - 10,
            sc
          );
        }
        if (!ob.reported) {
          pxRect(gCtx, ob.x + ob.w / 2 - 12, sidewalkTop - 22, 24, 16, '#F4B400');
          gCtx.fillStyle = '#1E1E24';
          gCtx.font = 'bold 12px sans-serif';
          gCtx.fillText('!', ob.x + ob.w / 2 - 2, sidewalkTop - 9);
        }
      }
    } else if (ob.type === 'car') {
      pxRect(gCtx, ob.x - 4, roadTop + 2, ob.w + 8, 46, 'rgba(0, 87, 184, 0.32)');
      const cy = roadTop - 16;
      pxRect(gCtx, ob.x, cy + 16, ob.w, 26, ob.color);
      pxRect(gCtx, ob.x + 14, cy, ob.w - 28, 18, ob.color);
      pxRect(gCtx, ob.x + 20, cy + 3, ob.w - 40, 12, '#CBE7FF');
      pxRect(gCtx, ob.x + 12, cy + 38, 16, 12, '#1E1E24');
      pxRect(gCtx, ob.x + ob.w - 28, cy + 38, 16, 12, '#1E1E24');
      pxRect(gCtx, ob.x + 2, cy + 24, 6, 8, '#FDE047');
      if (ob.hasCredential) {
        drawPcdBadge(gCtx, ob.x + 36, cy + 1, 24, 16);
      } else if (!ob.reported) {
        pxRect(gCtx, ob.x + 38, cy - 16, 20, 14, '#D92D20');
        gCtx.fillStyle = '#FFFFFF';
        gCtx.font = 'bold 11px sans-serif';
        gCtx.fillText('!', ob.x + 46, cy - 5);
      }
    }
  }

  for (let j = 0; j < state.traffic.length; j++) {
    const tc = state.traffic[j]!;
    const ty = dashY + 12;
    pxRect(gCtx, tc.x, ty + 14, tc.w, 24, tc.color);
    pxRect(gCtx, tc.x + 10, ty, tc.w - 22, 16, tc.color);
    pxRect(gCtx, tc.x + 14, ty + 3, tc.w - 30, 11, '#CBE7FF');
    pxRect(gCtx, tc.x + 10, ty + 34, 14, 11, '#1E1E24');
    pxRect(gCtx, tc.x + tc.w - 24, ty + 34, 14, 11, '#1E1E24');
    pxRect(gCtx, tc.x - 2, ty + 20, 6, 8, '#FEF08A');
  }

  for (let bi = 0; bi < state.bonuses.length; bi++) {
    const bonus = state.bonuses[bi]!;
    if (bonus.collected) continue;
    const by = bonus.lane === 0 ? sidewalkBottom - 36 : roadBottom - 40;
    const pulse = (Math.sin(state.animTime * 8) + 1) * 0.5;
    drawClockIcon(gCtx, Math.round(bonus.x), Math.round(by), pulse);
  }

  const onElevation = (state.onStairs || state.onRamp) && state.lane === 0;
  let stairElev = 0;
  if (onElevation) {
    stairElev =
      state.stairDir === 'up'
        ? -Math.round(state.stairProgress * 14)
        : Math.round(state.stairProgress * 14);
  }
  const exBob = state.onStairs && state.lane === 0 ? Math.sin(state.animTime * 18) * 2.5 : 0;
  const playerFootY = (state.lane === 0 ? sidewalkBottom - 10 + stairElev : roadBottom - 16) + exBob;
  const blink = state.invulnTimer > 0 && Math.floor(state.invulnTimer * 12) % 2 === 0;
  if (!blink) {
    drawCharacterSprite(
      gCtx,
      playerX,
      playerFootY,
      2.4,
      gender,
      profile,
      state.animTime,
      state.reportFlash > 0 || state.reportPendingTimer > 0
    );
  }

  if (state.reportPendingTimer > 0) {
    const barW = 76;
    const barH = 10;
    const barX = Math.round(playerX - barW / 2);
    const barY = Math.round(playerFootY - 82);
    const pct = Math.max(0, Math.min(1, 1 - state.reportPendingTimer / 0.5));
    pxRect(gCtx, barX - 2, barY - 14, barW + 4, 28, 'rgba(30, 30, 36, 0.88)');
    gCtx.fillStyle = '#F4B400';
    gCtx.font = 'bold 10px sans-serif';
    gCtx.textAlign = 'center';
    gCtx.fillText('Registrando...', playerX, barY - 3);
    gCtx.textAlign = 'left';
    pxRect(gCtx, barX, barY, barW, barH, '#363640');
    pxRect(gCtx, barX + 1, barY + 1, Math.round((barW - 2) * pct), barH - 2, '#F4B400');
  }

  if ((state.onStairs || state.onRamp) && state.lane === 0) {
    const label = state.onRamp
      ? state.stairDir === 'up'
        ? 'Subindo rampa'
        : 'Descendo rampa'
      : state.stairDir === 'up'
        ? 'Subindo...'
        : 'Descendo...';
    const tagW = state.onRamp ? 96 : 78;
    pxRect(gCtx, playerX - tagW / 2, Math.round(playerFootY - 82), tagW, 18, state.onRamp ? '#0F766E' : '#6B0F6C');
    gCtx.fillStyle = '#FFFFFF';
    gCtx.font = 'bold 11px sans-serif';
    gCtx.textAlign = 'center';
    gCtx.fillText(label, playerX, Math.round(playerFootY - 69));
    gCtx.textAlign = 'left';
  }

  for (let pi = 0; pi < state.popups.length; pi++) {
    const pop = state.popups[pi]!;
    gCtx.save();
    gCtx.globalAlpha = Math.max(0, Math.min(1, pop.life));
    gCtx.font = 'bold 15px sans-serif';
    gCtx.textAlign = 'center';
    gCtx.fillStyle = '#FFFFFF';
    gCtx.fillText(pop.text, Math.round(pop.x) + 1, Math.round(pop.y) + 1);
    gCtx.fillStyle = pop.color;
    gCtx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    gCtx.restore();
  }

  if (state.reportFlash > 0) {
    gCtx.fillStyle = `rgba(244, 180, 0, ${state.reportFlash * 0.45})`;
    gCtx.fillRect(0, 0, w, h);
  }
}
