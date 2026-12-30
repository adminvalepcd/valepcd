/**
 * Carregamento dos sprites do Multei Run HD (atlas JSON + WebP) e troca de paleta dos personagens
 * (tom de pele e cor da camiseta), feita uma única vez por combinação e guardada em cache.
 */

export interface AtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AtlasEntry {
  src: string;
  w: number;
  h: number;
  frames?: AtlasFrame[];
}

export type Atlas = Record<string, AtlasEntry>;

export const SPRITES_BASE = '/images/multei/game';

/** Sprites usados em qualquer partida (cenário, obstáculos, carros e efeitos) */
export const CORE_SPRITE_KEYS = [
  'bg_sky',
  'bg_far',
  'bg_near',
  'bg_street',
  'ground_sidewalk',
  'obstacles_problem',
  'obstacles_fixed',
  'bridge_stairs',
  'bridge_ramp',
  'fx',
  'cars_parked',
  'cars_traffic',
  'car_wheel',
  'rider',
  'pcd_sign',
  'credential',
  'crosswalk_road',
  'curb_parts',
  'no_ramp_sign',
  'polaroids',
  'butterfly',
  'extras',
  'ground_perfect',
  'rewards',
  'pu_thruster',
  'pu_drone'
] as const;

let atlasCache: Atlas | null = null;
let atlasPromise: Promise<Atlas> | null = null;
const imagePromises = new Map<string, Promise<HTMLImageElement | null>>();
const loadedImages = new Map<string, HTMLImageElement>();
const recolorCache = new Map<string, HTMLCanvasElement>();

export function getAtlas(): Atlas | null {
  return atlasCache;
}

export function loadAtlas(): Promise<Atlas> {
  if (atlasCache) return Promise.resolve(atlasCache);
  if (!atlasPromise) {
    // no-cache: sempre revalida o atlas (ETag) — ele aponta para folhas versionadas (?v=hash),
    // então um atlas novo nunca é combinado com uma folha antiga guardada pelo navegador
    atlasPromise = fetch(`${SPRITES_BASE}/atlas.json`, { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`atlas ${res.status}`);
        return res.json() as Promise<Atlas>;
      })
      .then((data) => {
        atlasCache = data;
        return data;
      })
      .catch((err) => {
        atlasPromise = null;
        throw err;
      });
  }
  return atlasPromise;
}

export async function loadSprite(key: string): Promise<HTMLImageElement | null> {
  const loaded = loadedImages.get(key);
  if (loaded) return loaded;
  const pending = imagePromises.get(key);
  if (pending) return pending;

  const promise = loadAtlas()
    .then(
      (atlas) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          const entry = atlas[key];
          if (!entry || typeof window === 'undefined') {
            resolve(null);
            return;
          }
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            loadedImages.set(key, img);
            resolve(img);
          };
          img.onerror = () => resolve(null);
          img.src = `${SPRITES_BASE}/${entry.src}`;
        })
    )
    .catch(() => null);

  imagePromises.set(key, promise);
  return promise;
}

export function preloadSprites(keys: readonly string[]): Promise<Array<HTMLImageElement | null>> {
  return Promise.all(keys.map((k) => loadSprite(k)));
}

export function getSprite(key: string): HTMLImageElement | null {
  return loadedImages.get(key) || null;
}

export function getFrame(key: string, index: number): AtlasFrame | null {
  const frames = atlasCache?.[key]?.frames;
  if (!frames || frames.length === 0) return null;
  return frames[((index % frames.length) + frames.length) % frames.length] || null;
}

export function frameCount(key: string): number {
  return atlasCache?.[key]?.frames?.length || 0;
}

// ---------------------------------------------------------------------------
// Troca de paleta
// ---------------------------------------------------------------------------
const BASE_SKIN = '#C98B5E';
const BASE_SHIRT = '#2F9E8F';

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hh = h / 360;
  if (s === 0) return [l * 255, l * 255, l * 255];
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, hh + 1 / 3) * 255, hue2rgb(p, q, hh) * 255, hue2rgb(p, q, hh - 1 / 3) * 255];
}

const BASE_SKIN_L = rgbToHsl(...hexToRgb(BASE_SKIN))[2];
const BASE_SHIRT_L = rgbToHsl(...hexToRgb(BASE_SHIRT))[2];

/**
 * Devolve a folha do personagem com tom de pele e camiseta trocados (canvas em cache).
 * Enquanto a imagem não carregou, devolve null.
 */
export function getRecoloredSheet(key: string, skinHex: string, shirtHex: string): HTMLCanvasElement | null {
  const cacheKey = `${key}|${skinHex}|${shirtHex}`;
  const cached = recolorCache.get(cacheKey);
  if (cached) return cached;

  const img = getSprite(key);
  if (!img || typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);

  try {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;
    const [sh, ss, sl] = rgbToHsl(...hexToRgb(skinHex));
    const [th, ts, tl] = rgbToHsl(...hexToRgb(shirtHex));
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] === 0) continue;
      const [h, s, l] = rgbToHsl(px[i]!, px[i + 1]!, px[i + 2]!);
      if (h >= 8 && h <= 40 && s >= 0.2 && s <= 0.78 && l >= 0.3 && l <= 0.86) {
        const nl = Math.min(0.95, Math.max(0.05, sl * (l / BASE_SKIN_L)));
        const [r, g, b] = hslToRgb(sh, ss, nl);
        px[i] = r;
        px[i + 1] = g;
        px[i + 2] = b;
      } else if (h >= 150 && h <= 190 && s >= 0.3 && l >= 0.15 && l <= 0.7) {
        const nl = Math.min(0.9, Math.max(0.08, tl * (l / BASE_SHIRT_L)));
        const [r, g, b] = hslToRgb(th, ts, nl);
        px[i] = r;
        px[i + 1] = g;
        px[i + 2] = b;
      }
    }
    ctx.putImageData(data, 0, 0);
  } catch {
    // Se a leitura de pixels falhar, usa a folha original sem troca de paleta
  }

  recolorCache.set(cacheKey, canvas);
  return canvas;
}
