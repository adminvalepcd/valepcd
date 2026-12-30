/**
 * Motor de áudio 16-bit (Web Audio API) do Multei Run, no espírito dos consoles de 16 bits:
 * trilha com melodia em onda de pulso com vibrato, arpejo, baixo filtrado e bateria de ruído,
 * passando por um eco curto e um compressor. Efeitos sonoros em camadas (tom + ruído + eco).
 * O sequenciador agenda as notas pelo relógio do AudioContext (sem atraso acumulado).
 */

export type MulteiRunSfxName =
  | 'click'
  | 'step'
  | 'lane'
  | 'reportMob'
  | 'reportTraf'
  | 'wood'
  | 'error'
  | 'hit'
  | 'bonus'
  | 'win'
  /** pegou o foguete / fim do power-up */
  | 'powerup'
  | 'powerdown'
  /** fim de partida por tempo: vinheta de "acabou!" */
  | 'finish'
  /** fim de partida por vidas */
  | 'lose';

export interface MulteiRunAudioController {
  ensureAudio: () => void;
  startMusic: () => void;
  stopMusic: () => void;
  playSfx: (name: MulteiRunSfxName) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;
  /** liga/desliga o tema animado do Modo Especial (troca no próximo tempo, com crossfade curto) */
  setSpecial: (active: boolean) => void;
  /** liga/desliga o tema de ação do power-up */
  setPower: (active: boolean) => void;
  dispose: () => void;
}

// ---------------------------------------------------------------------------
// Trilha: 8 compassos em Dó maior (I–vi–IV–V), 132 bpm, 16 semicolcheias por compasso
// ---------------------------------------------------------------------------
const BPM = 132;
const STEP = 60 / BPM / 4;
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// prettier-ignore
const MELODY: readonly number[] = [
  76, 0, 79, 0, 84, 0, 79, 76, 74, 0, 76, 79, 0, 0, 76, 0,
  72, 0, 76, 0, 81, 0, 79, 76, 74, 0, 72, 0, 69, 0, 72, 0,
  77, 0, 81, 0, 84, 0, 81, 77, 79, 0, 77, 76, 0, 0, 74, 0,
  74, 0, 79, 0, 83, 0, 81, 79, 77, 0, 76, 74, 71, 0, 74, 0,
  76, 79, 84, 0, 83, 84, 0, 79, 76, 0, 79, 0, 84, 0, 86, 0,
  84, 0, 81, 0, 76, 0, 81, 0, 79, 77, 76, 0, 72, 0, 76, 0,
  77, 0, 81, 84, 0, 84, 86, 0, 84, 0, 81, 0, 77, 0, 79, 0,
  79, 0, 83, 0, 86, 0, 83, 79, 0, 77, 76, 74, 72, 0, 0, 0
];
/** fundamental de cada compasso (C, Am, F, G) */
const ROOTS: readonly number[] = [48, 45, 41, 43, 48, 45, 41, 43];
const CHORDS: Record<number, readonly number[]> = {
  48: [72, 76, 79],
  45: [69, 72, 76],
  41: [65, 69, 72],
  43: [67, 71, 74]
};
// baixo: fundamental (0), quinta (7) e oitava (12) em ritmo sincopado
// prettier-ignore
const BASS_PATTERN: readonly (number | null)[] = [0, null, null, 12, null, null, 0, null, 7, null, null, 12, null, 0, 7, null];
const KICK = new Set([0, 8, 10]);
const SNARE = new Set([4, 12]);

// ---------------------------------------------------------------------------
// Tema do Modo Especial: mesmo tom (Dó maior), 160 bpm, I–V–vi–IV, bateria "four on the floor"
// ---------------------------------------------------------------------------
const SPECIAL_BPM = 160;
const SPECIAL_STEP = 60 / SPECIAL_BPM / 4;
// prettier-ignore
const SPECIAL_MELODY: readonly number[] = [
  84, 0, 88, 91, 0, 88, 84, 0, 86, 88, 0, 84, 79, 0, 84, 0,
  86, 0, 91, 0, 95, 0, 91, 86, 0, 83, 86, 0, 91, 0, 86, 0,
  88, 0, 84, 88, 0, 93, 91, 0, 88, 0, 84, 0, 81, 84, 88, 0,
  89, 0, 88, 86, 84, 0, 81, 0, 84, 86, 88, 0, 91, 0, 96, 0
];
const SPECIAL_ROOTS: readonly number[] = [48, 43, 45, 41];
// ---------------------------------------------------------------------------
// Tema de ação do power-up: Lá menor (relativo de Dó), 168 bpm, vi–IV–I–V, baixo galopante
// ---------------------------------------------------------------------------
const POWER_BPM = 168;
const POWER_STEP = 60 / POWER_BPM / 4;
// prettier-ignore
const POWER_MELODY: readonly number[] = [
  81, 81, 0, 81, 0, 84, 0, 88, 0, 86, 84, 0, 83, 0, 84, 0,
  81, 81, 0, 81, 0, 84, 0, 89, 0, 88, 84, 0, 81, 0, 84, 0,
  84, 84, 0, 84, 0, 88, 0, 91, 0, 88, 86, 0, 84, 0, 88, 0,
  86, 86, 0, 86, 0, 91, 0, 95, 93, 91, 90, 91, 0, 88, 86, 83
];
const POWER_ROOTS: readonly number[] = [45, 41, 48, 43];
const SPECIAL_KICK = new Set([0, 4, 8, 12]);
const SPECIAL_SNARE = new Set([4, 12]);

export function createMulteiRunAudio(options: { shouldPauseMusic?: () => boolean }): MulteiRunAudioController {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let musicBus: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let echoIn: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let pulseWave: PeriodicWave | null = null;
  let musicEnabled = true;
  let sfxEnabled = true;
  let disposed = false;
  let schedTimer: ReturnType<typeof setInterval> | null = null;
  let nextTime = 0;
  let step = 0;
  let specialStep = 0;
  let powerStep = 0;
  /** modo tocando agora e modo pedido (a troca acontece no próximo tempo) */
  type MusicMode = 'normal' | 'special' | 'power';
  let mode: MusicMode = 'normal';
  let wantMode: MusicMode = 'normal';

  // -------------------------------------------------------------------------
  // Grafo de áudio
  // -------------------------------------------------------------------------
  const build = (c: AudioContext) => {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    master = c.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    comp.connect(c.destination);

    musicBus = c.createGain();
    musicBus.gain.value = 0.55;
    musicBus.connect(master);
    sfxBus = c.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);

    // eco curto com filtro (a "sala" típica dos 16 bits)
    echoIn = c.createGain();
    echoIn.gain.value = 0.28;
    const delay = c.createDelay(1);
    delay.delayTime.value = STEP * 3;
    const fb = c.createGain();
    fb.gain.value = 0.32;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    echoIn.connect(delay);
    delay.connect(lp);
    lp.connect(fb);
    fb.connect(delay);
    lp.connect(master);

    // ruído branco para bateria e texturas
    noiseBuffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // onda de pulso 25% (timbre clássico de melodia)
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25);
    pulseWave = c.createPeriodicWave(real, imag);
  };

  const ensureAudio = () => {
    if (disposed || typeof window === 'undefined') return;
    try {
      if (!ctx) {
        const Ctor =
          window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        ctx = new Ctor();
        build(ctx);
      }
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    } catch {
      // sem Web Audio: segue em silêncio
    }
  };

  // -------------------------------------------------------------------------
  // Vozes
  // -------------------------------------------------------------------------
  interface VoiceOpts {
    type?: OscillatorType | 'pulse';
    gain?: number;
    attack?: number;
    release?: number;
    slideTo?: number;
    vibrato?: number;
    cutoff?: number;
    detune?: number;
    echo?: boolean;
  }

  const voice = (bus: GainNode | null, freq: number, t: number, dur: number, o: VoiceOpts = {}) => {
    if (!ctx || !bus || !freq) return;
    const osc = ctx.createOscillator();
    if (o.type === 'pulse' && pulseWave) osc.setPeriodicWave(pulseWave);
    else osc.type = (o.type as OscillatorType) || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.slideTo), t + dur);
    if (o.detune) osc.detune.value = o.detune;
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(freq * o.vibrato, t + Math.min(0.12, dur));
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    const g = ctx.createGain();
    const peak = o.gain ?? 0.1;
    const a = o.attack ?? 0.005;
    const r = o.release ?? 0.06;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - r));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = osc;
    if (o.cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(o.cutoff, t);
      f.Q.value = 1.2;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(bus);
    if (o.echo && echoIn) g.connect(echoIn);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  const noise = (
    bus: GainNode | null,
    t: number,
    dur: number,
    o: { gain?: number; type?: BiquadFilterType; freq?: number; sweepTo?: number; q?: number; echo?: boolean } = {}
  ) => {
    if (!ctx || !bus || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'highpass';
    f.frequency.setValueAtTime(o.freq ?? 6000, t);
    if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, t + dur);
    f.Q.value = o.q ?? 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.gain ?? 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(bus);
    if (o.echo && echoIn) g.connect(echoIn);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  };

  const kick = (t: number) => {
    voice(musicBus, 150, t, 0.16, { type: 'sine', gain: 0.5, slideTo: 42, release: 0.12 });
    noise(musicBus, t, 0.02, { gain: 0.05, type: 'lowpass', freq: 1800 });
  };
  const snare = (t: number) => {
    noise(musicBus, t, 0.14, { gain: 0.16, type: 'bandpass', freq: 2400, q: 0.7 });
    voice(musicBus, 220, t, 0.08, { type: 'triangle', gain: 0.12, slideTo: 140 });
  };
  const hat = (t: number, accent: boolean) => noise(musicBus, t, accent ? 0.05 : 0.03, { gain: accent ? 0.05 : 0.03, freq: 8000 });

  // -------------------------------------------------------------------------
  // Sequenciador da trilha (agenda ~120 ms à frente)
  // -------------------------------------------------------------------------
  const scheduleStep = (t: number, s: number) => {
    if (options.shouldPauseMusic?.()) return;
    const bar = Math.floor(s / 16) % ROOTS.length;
    const pos = s % 16;
    const root = ROOTS[bar]!;

    const m = MELODY[s % MELODY.length] || 0;
    if (m) {
      // nota sustenta até a próxima (legato) com vibrato
      let len = 1;
      while (len < 4 && !MELODY[(s + len) % MELODY.length]) len++;
      voice(musicBus, midi(m), t, STEP * len * 0.95, { type: 'pulse', gain: 0.075, vibrato: 0.012, release: 0.05, echo: true, cutoff: 5200 });
      voice(musicBus, midi(m), t, STEP * len * 0.95, { type: 'pulse', gain: 0.03, detune: 9, release: 0.05 });
    }
    // arpejo do acorde em semicolcheias (suave)
    const chord = CHORDS[root]!;
    voice(musicBus, midi(chord[pos % 3]!), t, STEP * 0.9, { type: 'triangle', gain: 0.035, release: 0.04 });

    const b = BASS_PATTERN[pos];
    if (b !== null && b !== undefined) {
      voice(musicBus, midi(root + b - 12), t, STEP * 1.6, { type: 'sawtooth', gain: 0.11, cutoff: 700, release: 0.08 });
    }

    if (KICK.has(pos)) kick(t);
    if (SNARE.has(pos)) snare(t);
    if (pos % 2 === 0) hat(t, pos % 4 === 2);
  };

  const pump = () => {
    if (!ctx || disposed) return;
    while (nextTime < ctx.currentTime + 0.12) {
      // troca de tema só na cabeça do tempo, com um mergulho curto de volume (crossfade)
      const onBeat = (mode === 'normal' ? step : mode === 'special' ? specialStep : powerStep) % 4 === 0;
      if (wantMode !== mode && onBeat) {
        mode = wantMode;
        if (mode === 'special') specialStep = 0;
        if (mode === 'power') powerStep = 0;
        if (musicBus) {
          const g = musicBus.gain;
          g.cancelScheduledValues(nextTime);
          g.setValueAtTime(0.3, nextTime);
          g.linearRampToValueAtTime(0.55, nextTime + 0.3);
        }
      }
      if (mode === 'special') {
        scheduleSpecialStep(nextTime, specialStep);
        specialStep = (specialStep + 1) % SPECIAL_MELODY.length;
        nextTime += SPECIAL_STEP;
      } else if (mode === 'power') {
        schedulePowerStep(nextTime, powerStep);
        powerStep = (powerStep + 1) % POWER_MELODY.length;
        nextTime += POWER_STEP;
      } else {
        // a trilha normal volta do ponto em que parou
        scheduleStep(nextTime, step);
        step = (step + 1) % MELODY.length;
        nextTime += STEP;
      }
    }
  };

  const scheduleSpecialStep = (t: number, s: number) => {
    if (options.shouldPauseMusic?.()) return;
    const bar = Math.floor(s / 16) % SPECIAL_ROOTS.length;
    const pos = s % 16;
    const root = SPECIAL_ROOTS[bar]!;
    const m = SPECIAL_MELODY[s % SPECIAL_MELODY.length] || 0;
    if (m) {
      let len = 1;
      while (len < 3 && !SPECIAL_MELODY[(s + len) % SPECIAL_MELODY.length]) len++;
      voice(musicBus, midi(m), t, SPECIAL_STEP * len * 0.92, { type: 'pulse', gain: 0.08, vibrato: 0.01, release: 0.04, echo: true, cutoff: 6400 });
      voice(musicBus, midi(m - 12), t, SPECIAL_STEP * len * 0.92, { type: 'square', gain: 0.025, release: 0.04 });
    }
    // arpejo rápido subindo em oitava
    const chord = CHORDS[root] ?? CHORDS[48]!;
    const arp = [chord[0]!, chord[1]!, chord[2]!, chord[0]! + 12];
    voice(musicBus, midi(arp[pos % 4]!), t, SPECIAL_STEP * 0.85, { type: 'triangle', gain: 0.045, release: 0.03 });
    // baixo em colcheias com oitava
    if (pos % 2 === 0) {
      voice(musicBus, midi(root - 12 + (pos % 4 === 2 ? 12 : 0)), t, SPECIAL_STEP * 1.7, { type: 'sawtooth', gain: 0.11, cutoff: 900, release: 0.06 });
    }
    if (SPECIAL_KICK.has(pos)) kick(t);
    if (SPECIAL_SNARE.has(pos)) snare(t);
    hat(t, pos % 2 === 1);
    // "brilho" no começo de cada compasso
    if (pos === 0) noise(musicBus, t, 0.35, { gain: 0.03, freq: 9000, echo: true });
  };

  const schedulePowerStep = (t: number, s: number) => {
    if (options.shouldPauseMusic?.()) return;
    const pos = s % 16;
    const root = POWER_ROOTS[Math.floor(s / 16) % POWER_ROOTS.length]!;
    const m = POWER_MELODY[s] || 0;
    if (m) {
      const len = POWER_MELODY[(s + 1) % POWER_MELODY.length] ? 1 : 2;
      voice(musicBus, midi(m), t, POWER_STEP * len * 0.9, { type: 'pulse', gain: 0.085, vibrato: 0.012, release: 0.03, echo: true, cutoff: 6800 });
      voice(musicBus, midi(m), t, POWER_STEP * len * 0.9, { type: 'sawtooth', gain: 0.022, detune: 12, release: 0.03, cutoff: 3600 });
    }
    // baixo galopante (colcheia + duas semicolcheias)
    if (pos % 4 !== 1) {
      voice(musicBus, midi(root - 12 + (pos % 8 === 6 ? 12 : 0)), t, POWER_STEP * 0.95, { type: 'sawtooth', gain: 0.125, cutoff: 1000, release: 0.03 });
    }
    // acorde seco nos contratempos
    if (pos % 4 === 2) for (const n of CHORDS[root]!) voice(musicBus, midi(n - 12), t, POWER_STEP * 0.8, { type: 'square', gain: 0.016, release: 0.03, cutoff: 2600 });
    if (pos % 4 === 0 || pos === 14) kick(t);
    if (pos % 8 === 4) snare(t);
    // virada no fim de cada volta
    if (s >= POWER_MELODY.length - 4) snare(t);
    hat(t, pos % 4 === 2);
  };

  const setSpecial = (active: boolean) => {
    wantMode = active ? 'special' : 'normal';
  };
  const setPower = (active: boolean) => {
    wantMode = active ? 'power' : 'normal';
  };

  const startMusic = () => {
    if (disposed || !musicEnabled || schedTimer) return;
    ensureAudio();
    if (!ctx) return;
    step = 0;
    specialStep = 0;
    powerStep = 0;
    mode = wantMode;
    nextTime = ctx.currentTime + 0.06;
    if (musicBus) {
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setValueAtTime(0.55, ctx.currentTime);
    }
    schedTimer = setInterval(pump, 25);
    pump();
  };

  const stopMusic = () => {
    if (schedTimer) {
      clearInterval(schedTimer);
      schedTimer = null;
    }
    // corta o que já estava agendado com um fade curto
    if (ctx && musicBus) {
      const now = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setValueAtTime(musicBus.gain.value, now);
      musicBus.gain.linearRampToValueAtTime(0, now + 0.15);
      const bus = musicBus;
      const c = ctx;
      setTimeout(() => {
        try {
          if (!schedTimer && c.state !== 'closed') bus.gain.setValueAtTime(0.55, c.currentTime + 0.2);
        } catch {
          // contexto já encerrado
        }
      }, 400);
    }
  };

  // -------------------------------------------------------------------------
  // Efeitos sonoros
  // -------------------------------------------------------------------------
  const now = () => (ctx ? ctx.currentTime : 0);
  const notes = (seq: Array<[number, number, number]>, o: VoiceOpts = {}) => {
    const t0 = now();
    for (const [n, at, dur] of seq) voice(sfxBus, midi(n), t0 + at, dur, { type: 'pulse', gain: 0.12, echo: true, ...o });
  };

  const sfxMap: Record<MulteiRunSfxName, () => void> = {
    click: () => {
      voice(sfxBus, 1320, now(), 0.045, { type: 'pulse', gain: 0.07, slideTo: 1760 });
    },
    step: () => noise(sfxBus, now(), 0.035, { gain: 0.025, type: 'lowpass', freq: 900 }),
    lane: () => {
      voice(sfxBus, 520, now(), 0.11, { type: 'triangle', gain: 0.1, slideTo: 1040 });
      noise(sfxBus, now(), 0.1, { gain: 0.035, type: 'bandpass', freq: 1200, sweepTo: 4200, q: 2 });
    },
    reportMob: () => {
      notes([[84, 0, 0.09], [88, 0.07, 0.09], [91, 0.14, 0.09], [96, 0.21, 0.22]]);
      noise(sfxBus, now() + 0.2, 0.25, { gain: 0.03, freq: 9000, echo: true });
    },
    reportTraf: () => {
      // "clique" de câmera + sino
      noise(sfxBus, now(), 0.05, { gain: 0.12, type: 'bandpass', freq: 3000, q: 1.5 });
      noise(sfxBus, now() + 0.06, 0.04, { gain: 0.08, type: 'bandpass', freq: 2000, q: 1.5 });
      notes([[79, 0.1, 0.12], [86, 0.18, 0.26]], { type: 'sine', gain: 0.14 });
    },
    wood: () => {
      voice(sfxBus, 190, now(), 0.09, { type: 'triangle', gain: 0.22, slideTo: 120 });
      noise(sfxBus, now(), 0.06, { gain: 0.08, type: 'bandpass', freq: 900, q: 3 });
      voice(sfxBus, 240, now() + 0.09, 0.08, { type: 'triangle', gain: 0.16, slideTo: 150 });
    },
    error: () => {
      notes([[58, 0, 0.12], [53, 0.12, 0.22]], { type: 'sawtooth', gain: 0.1, cutoff: 1400, echo: false });
    },
    hit: () => {
      noise(sfxBus, now(), 0.18, { gain: 0.2, type: 'lowpass', freq: 2200, sweepTo: 300 });
      voice(sfxBus, 220, now(), 0.22, { type: 'square', gain: 0.1, slideTo: 70, cutoff: 1800 });
    },
    bonus: () => {
      notes([[79, 0, 0.07], [83, 0.06, 0.07], [86, 0.12, 0.07], [91, 0.18, 0.07], [95, 0.24, 0.2]], { gain: 0.1 });
      noise(sfxBus, now() + 0.22, 0.3, { gain: 0.025, freq: 10000, echo: true });
    },
    powerup: () => {
      // subida de motor + arpejo brilhante
      const t0 = now();
      voice(sfxBus, 110, t0, 0.34, { type: 'sawtooth', gain: 0.12, slideTo: 880, cutoff: 3200, release: 0.08 });
      noise(sfxBus, t0 + 0.18, 0.45, { gain: 0.12, type: 'bandpass', freq: 700, sweepTo: 6000, q: 1, echo: true });
      notes([[81, 0.2, 0.07], [88, 0.27, 0.07], [93, 0.34, 0.07], [96, 0.41, 0.28]], { gain: 0.11 });
    },
    powerdown: () => {
      voice(sfxBus, 720, now(), 0.32, { type: 'triangle', gain: 0.13, slideTo: 160, release: 0.1 });
      noise(sfxBus, now() + 0.12, 0.2, { gain: 0.06, type: 'lowpass', freq: 1600, sweepTo: 300 });
    },
    win: () => notes([[72, 0, 0.1], [76, 0.1, 0.1], [79, 0.2, 0.25]]),
    finish: () => {
      // vinheta de "acabou!": subida, acorde final com brilho
      const t0 = now();
      notes([[72, 0, 0.12], [76, 0.12, 0.12], [79, 0.24, 0.12], [84, 0.36, 0.14], [83, 0.52, 0.1], [84, 0.64, 0.7]], { gain: 0.11, vibrato: 0.01 });
      for (const n of [60, 64, 67]) voice(sfxBus, midi(n), t0 + 0.64, 0.8, { type: 'triangle', gain: 0.07, release: 0.4 });
      voice(sfxBus, midi(36), t0 + 0.64, 0.8, { type: 'sawtooth', gain: 0.1, cutoff: 600, release: 0.4 });
      noise(sfxBus, t0 + 0.64, 0.6, { gain: 0.05, type: 'bandpass', freq: 2400 });
      noise(sfxBus, t0 + 0.64, 0.9, { gain: 0.025, freq: 9000, echo: true });
    },
    lose: () => {
      // descida melancólica que termina em acorde menor
      const t0 = now();
      notes([[76, 0, 0.16], [74, 0.16, 0.16], [72, 0.32, 0.16], [71, 0.48, 0.2], [69, 0.7, 0.7]], { gain: 0.1, vibrato: 0.014 });
      for (const n of [57, 60, 64]) voice(sfxBus, midi(n), t0 + 0.7, 0.8, { type: 'triangle', gain: 0.06, release: 0.4 });
      voice(sfxBus, midi(33), t0 + 0.7, 0.8, { type: 'sawtooth', gain: 0.1, cutoff: 500, release: 0.4 });
    }
  };

  const playSfx = (name: MulteiRunSfxName) => {
    if (disposed || !sfxEnabled) return;
    ensureAudio();
    if (!ctx) return;
    try {
      sfxMap[name]?.();
    } catch {
      // ignora erro transitório de áudio
    }
  };

  const setMusicEnabled = (enabled: boolean) => {
    musicEnabled = enabled;
    if (musicEnabled) startMusic();
    else stopMusic();
  };

  const setSfxEnabled = (enabled: boolean) => {
    sfxEnabled = enabled;
  };

  const dispose = () => {
    disposed = true;
    if (schedTimer) clearInterval(schedTimer);
    schedTimer = null;
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = null;
    }
  };

  return { ensureAudio, startMusic, stopMusic, playSfx, setMusicEnabled, setSfxEnabled, setSpecial, setPower, dispose };
}
