/**
 * Motor de áudio 8-bit (Web Audio API) para o jogo Multei Run.
 * Encapsula trilha sonora em loop, efeitos sonoros (SFX) e limpeza segura de recursos.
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
  | 'win';

const MELODY: readonly number[] = [
  523.25, 0, 659.25, 783.99, 659.25, 0, 880.0, 783.99,
  698.46, 0, 659.25, 587.33, 523.25, 0, 587.33, 0,
  523.25, 0, 659.25, 783.99, 1046.5, 0, 880.0, 783.99,
  698.46, 783.99, 659.25, 587.33, 523.25, 0, 0, 0
];

const BASS: readonly number[] = [
  130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
  174.61, 0, 130.81, 0, 146.83, 0, 196.0, 0,
  130.81, 0, 196.0, 0, 220.0, 0, 196.0, 0,
  174.61, 0, 196.0, 0, 130.81, 0, 130.81, 0
];

export interface MulteiRunAudioController {
  ensureAudio: () => void;
  startMusic: () => void;
  stopMusic: () => void;
  playSfx: (name: MulteiRunSfxName) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

export function createMulteiRunAudio(options: {
  shouldPauseMusic?: () => boolean;
}): MulteiRunAudioController {
  let audioCtx: AudioContext | null = null;
  let musicEnabled = true;
  let sfxEnabled = true;
  let musicTimer: ReturnType<typeof setInterval> | null = null;
  let musicStep = 0;
  let disposed = false;
  const pendingTimeouts = new Set<ReturnType<typeof setTimeout>>();

  const scheduleTimeout = (fn: () => void, ms: number) => {
    if (disposed) return;
    const id = setTimeout(() => {
      pendingTimeouts.delete(id);
      if (!disposed) fn();
    }, ms);
    pendingTimeouts.add(id);
  };

  const ensureAudio = () => {
    if (disposed || typeof window === 'undefined') return;
    try {
      if (!audioCtx) {
        const AudioContextCtor =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioContextCtor) {
          audioCtx = new AudioContextCtor();
        }
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
    } catch {
      // Ambientes sem suporte à Web Audio API seguem silenciosos sem erro
    }
  };

  const tone = (
    freq: number,
    dur: number,
    type: OscillatorType = 'square',
    gainVal = 0.06,
    slide = 0
  ) => {
    if (disposed || !sfxEnabled) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slide) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // Ignora erro transitório de áudio
    }
  };

  const musicTone = (
    freq: number,
    dur: number,
    type: OscillatorType = 'square',
    gainVal = 0.02
  ) => {
    if (disposed || !musicEnabled || !audioCtx || !freq) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // Ignora erro transitório de áudio
    }
  };

  const startMusic = () => {
    if (disposed || !musicEnabled || musicTimer) return;
    ensureAudio();
    musicTimer = setInterval(() => {
      if (disposed || !musicEnabled || options.shouldPauseMusic?.()) return;
      ensureAudio();
      const mFreq = MELODY[musicStep % MELODY.length] || 0;
      const bFreq = BASS[musicStep % BASS.length] || 0;
      if (mFreq > 0) musicTone(mFreq, 0.14, 'square', 0.018);
      if (bFreq > 0) musicTone(bFreq, 0.16, 'triangle', 0.028);
      musicStep = (musicStep + 1) % MELODY.length;
    }, 165);
  };

  const stopMusic = () => {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  };

  const sfxMap: Record<MulteiRunSfxName, () => void> = {
    click: () => tone(520, 0.05, 'square', 0.04, 0),
    step: () => tone(190, 0.03, 'triangle', 0.02, -30),
    lane: () => tone(420, 0.06, 'sine', 0.05, 80),
    reportMob: () => {
      tone(660, 0.08, 'square', 0.06, 0);
      scheduleTimeout(() => tone(880, 0.11, 'square', 0.06, 0), 70);
    },
    reportTraf: () => {
      tone(540, 0.09, 'square', 0.065, 0);
      scheduleTimeout(() => tone(740, 0.1, 'square', 0.065, 0), 75);
    },
    wood: () => tone(150, 0.1, 'triangle', 0.1, -50),
    error: () => tone(190, 0.22, 'sawtooth', 0.075, -65),
    hit: () => tone(140, 0.22, 'sawtooth', 0.09, -55),
    bonus: () => {
      tone(587, 0.08, 'square', 0.06, 0);
      scheduleTimeout(() => tone(880, 0.08, 'square', 0.06, 0), 70);
      scheduleTimeout(() => tone(1174, 0.14, 'square', 0.07, 0), 140);
    },
    win: () => {
      tone(523, 0.1, 'square', 0.06, 0);
      scheduleTimeout(() => tone(659, 0.1, 'square', 0.06, 0), 110);
      scheduleTimeout(() => tone(784, 0.18, 'square', 0.07, 0), 220);
    }
  };

  const playSfx = (name: MulteiRunSfxName) => {
    if (disposed || !sfxEnabled) return;
    ensureAudio();
    sfxMap[name]?.();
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
    stopMusic();
    pendingTimeouts.forEach((id) => clearTimeout(id));
    pendingTimeouts.clear();
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  };

  return {
    ensureAudio,
    startMusic,
    stopMusic,
    playSfx,
    setMusicEnabled,
    setSfxEnabled,
    dispose
  };
}
