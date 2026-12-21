<template>
  <div class="multei-run-root">
    <!-- 1. TELA INICIAL -->
    <section
      v-show="gameMode === 'HOME'"
      class="screen"
      aria-labelledby="multei-run-logo"
      :inert="isAnyModalOpen"
      :aria-hidden="isAnyModalOpen ? 'true' : undefined"
    >
      <div class="card">
        <span class="mr-badge">Uma iniciativa Vale PcD</span>
        <h1 id="multei-run-logo" class="logo-title">MULTEI RUN</h1>
        <p>
          Percorra a rua, identifique barreiras de acessibilidade e infrações em vagas PcD e registre tudo no Multei.
        </p>
        <div class="hero-frame">
          <canvas
            ref="homeHeroRef"
            class="pixel-canvas home-hero-canvas"
            width="320"
            height="160"
            role="img"
            aria-label="Ilustração em pixel art de pessoas com deficiência percorrendo uma rua acessível com piso tátil e vaga PcD"
          ></canvas>
        </div>
        <div class="home-actions">
          <button
            :id="gameMode === 'HOME' ? 'multei-run-btn-iniciar' : undefined"
            ref="homeStartBtnRef"
            type="button"
            class="mr-btn mr-btn-primary multei-run-btn-iniciar"
            @click="handleHomeStart"
          >
            ▶ Iniciar
          </button>
          <a
            :id="gameMode === 'HOME' ? 'multei-run-link-site' : undefined"
            href="https://www.valepcd.com.br/multei"
            target="_blank"
            rel="noopener noreferrer"
            class="mr-btn mr-btn-gold multei-run-link-site"
            @click="handleGoToSite('tela_inicial')"
          >
            🌐 Ir para o site
          </a>
        </div>
        <a
          href="https://www.valepcd.com.br/multei/sobre"
          target="_blank"
          rel="noopener noreferrer"
          class="home-link"
        >
          Sobre o Multei (valepcd.com.br/multei/sobre)
        </a>
      </div>
    </section>

    <!-- 2. SELEÇÃO DE PERSONAGEM -->
    <section
      v-show="gameMode === 'SELECT'"
      class="screen"
      aria-labelledby="multei-run-select-title"
      :inert="isAnyModalOpen"
      :aria-hidden="isAnyModalOpen ? 'true' : undefined"
    >
      <div class="card">
        <span class="mr-badge">Escolha quem vai percorrer a rua</span>
        <h2 id="multei-run-select-title">Monte seu personagem</h2>
        <div class="preview-stage">
          <canvas
            ref="selectPreviewRef"
            class="pixel-canvas"
            width="128"
            height="128"
            role="img"
            :aria-label="`Prévia do personagem: ${selectedGender.label}, ${selectedProfile.label}`"
          ></canvas>
        </div>
        <p class="profile-hint">{{ selectedProfile.hint }}</p>

        <div class="option-group">
          <span class="option-label">Expressão / Gênero</span>
          <div class="chip-grid" role="group" aria-label="Expressão ou gênero do personagem">
            <button
              v-for="gender in MULTEI_RUN_GENDERS"
              :key="gender.id"
              type="button"
              class="chip"
              :class="{ active: selectedGender.id === gender.id }"
              :aria-pressed="selectedGender.id === gender.id ? 'true' : 'false'"
              @click="selectGender(gender)"
            >
              {{ gender.label }}
            </button>
          </div>
        </div>

        <div class="option-group">
          <span class="option-label">Deficiência / Recurso</span>
          <div class="chip-grid" role="group" aria-label="Deficiência ou recurso de acessibilidade">
            <button
              v-for="profile in MULTEI_RUN_PROFILES"
              :key="profile.id"
              type="button"
              class="chip"
              :class="{ active: selectedProfile.id === profile.id }"
              :aria-pressed="selectedProfile.id === profile.id ? 'true' : 'false'"
              @click="selectProfile(profile)"
            >
              {{ profile.label }}
            </button>
          </div>
        </div>

        <button type="button" class="mr-btn mr-btn-primary mr-btn-full btn-confirm-char" @click="handleConfirmCharacter">
          Jogar →
        </button>
      </div>
    </section>

    <!-- 3. TELA DE JOGO -->
    <main
      v-show="isGameScreenVisible"
      class="screen game-screen"
      :inert="isAnyModalOpen"
      :aria-hidden="isAnyModalOpen ? 'true' : undefined"
    >
      <header class="hud">
        <div class="hud-group">
          <span class="hearts" :aria-label="`${hud.lives} de 3 vidas`">{{ heartsText }}</span>
          <span class="hud-stat tabular-nums">{{ timerText }}</span>
        </div>
        <div class="hud-group">
          <span class="hud-stat gold tabular-nums">{{ hud.score }} pts</span>
          <span class="hud-stat tabular-nums">Mob: {{ hud.mobCount }}</span>
          <span class="hud-stat tabular-nums">Trân: {{ hud.trafCount }}</span>
          <button
            type="button"
            class="icon-btn"
            aria-label="Instruções"
            title="Instruções"
            @click="handleOpenHelp"
          >
            ?
          </button>
          <button
            type="button"
            class="icon-btn"
            :class="{ muted: !musicEnabled }"
            aria-label="Ligar ou desligar música"
            :aria-pressed="musicEnabled ? 'true' : 'false'"
            title="Música 8-bit"
            @click="toggleMusic"
          >
            {{ musicEnabled ? '🎵' : '🔇' }}
          </button>
          <button
            type="button"
            class="icon-btn"
            :class="{ muted: !sfxEnabled }"
            aria-label="Ligar ou desligar efeitos sonoros"
            :aria-pressed="sfxEnabled ? 'true' : 'false'"
            title="Efeitos sonoros"
            @click="toggleSfx"
          >
            {{ sfxEnabled ? '🔊' : '🔕' }}
          </button>
        </div>
      </header>

      <div ref="canvasWrapRef" class="canvas-wrap">
        <canvas ref="gameCanvasRef" class="game-canvas"></canvas>
        <div class="toast" :class="{ show: toastVisible }" role="status" aria-live="polite">
          {{ toastMessage }}
        </div>
      </div>

      <div class="controls">
        <div class="ctrl-col">
          <button
            type="button"
            class="ctrl-btn"
            aria-keyshortcuts="ArrowUp W"
            aria-describedby="mr-shortcut-up"
            @click="setLane(0)"
          >
            <span aria-hidden="true">⬆</span>
            <span>Calçada</span>
          </button>
          <div id="mr-shortcut-up" class="ctrl-shortcut">
            <span class="sr-only">Atalho no teclado: Seta para cima ou tecla W</span>
            <span class="ctrl-shortcut-visual" aria-hidden="true">
              <kbd>↑</kbd><span class="shortcut-sep">ou</span><kbd>W</kbd>
            </span>
          </div>
        </div>

        <div class="ctrl-col">
          <button
            type="button"
            class="ctrl-btn"
            aria-keyshortcuts="ArrowDown S"
            aria-describedby="mr-shortcut-down"
            @click="setLane(1)"
          >
            <span aria-hidden="true">⬇</span>
            <span>Rua</span>
          </button>
          <div id="mr-shortcut-down" class="ctrl-shortcut">
            <span class="sr-only">Atalho no teclado: Seta para baixo ou tecla S</span>
            <span class="ctrl-shortcut-visual" aria-hidden="true">
              <kbd>↓</kbd><span class="shortcut-sep">ou</span><kbd>S</kbd>
            </span>
          </div>
        </div>

        <div class="ctrl-col">
          <button
            type="button"
            class="ctrl-btn report"
            aria-keyshortcuts="Space Enter E"
            aria-describedby="mr-shortcut-report"
            @click="doReport"
          >
            <span aria-hidden="true">📱</span>
            <span>Denunciar no Multei</span>
          </button>
          <div id="mr-shortcut-report" class="ctrl-shortcut">
            <span class="sr-only">Atalho no teclado: Espaço, Enter ou tecla E</span>
            <span class="ctrl-shortcut-visual" aria-hidden="true">
              <kbd>Espaço</kbd><span class="shortcut-sep">/</span><kbd>Enter</kbd><span class="shortcut-sep">/</span><kbd>E</kbd>
            </span>
          </div>
        </div>
      </div>
    </main>

    <!-- 4. MODAL DE INSTRUÇÕES -->
    <div
      v-show="gameMode === 'INSTR'"
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="instrTitle"
    >
      <div ref="instructionsModalRef" class="modal-card">
        <span class="mr-badge">Como jogar</span>
        <h2 id="instrTitle">Guia rápido</h2>
        <p class="instr-lead">
          Fique na <strong>calçada</strong> para denunciar no Multei — na rua o registro fica bloqueado por segurança.
        </p>
        <div class="instr-grid">
          <div class="instr-item">
            <div class="instr-icon">
              <canvas ref="iconCredRef" class="pixel-canvas" width="36" height="36" aria-hidden="true"></canvas>
            </div>
            <div>
              <strong>Vaga PcD:</strong> carro <strong>sem</strong> credencial azul e branca (+15 pts).
              <strong>Com</strong> credencial NÃO denuncie (<strong>-20 pts / -3s</strong>).
            </div>
          </div>
          <div class="instr-item">
            <div class="instr-icon">
              <canvas ref="iconRampRef" class="pixel-canvas" width="36" height="36" aria-hidden="true"></canvas>
            </div>
            <div>
              <strong>Faixa de pedestre:</strong> azul com cadeira de rodas tem rampa (cadeirantes voltam à calçada sem perda de velocidade). Borda com
              <strong>X branco</strong> indica falta de rampa (+30 pts).
            </div>
          </div>
          <div class="instr-item">
            <div class="instr-icon">
              <canvas ref="iconStairsRampRef" class="pixel-canvas" width="36" height="36" aria-hidden="true"></canvas>
            </div>
            <div>
              <strong>Escadas e rampas com barras:</strong> escada sem rampa (+30 pts). <strong>Rampa com barras</strong> é acessível para todos (cadeirante -40% subindo / +10% descendo) — NÃO denuncie (<strong>-20 pts / -3s</strong>).
            </div>
          </div>
          <div class="instr-item">
            <div class="instr-icon">
              <canvas ref="iconPotholeRef" class="pixel-canvas" width="36" height="36" aria-hidden="true"></canvas>
            </div>
            <div>
              <strong>Buraco comum:</strong> denunciar (+25 pts) coloca uma <strong>tampa de madeira</strong> segura para passar por cima.
            </div>
          </div>
          <div class="instr-item">
            <div class="instr-icon">
              <canvas ref="iconFullPotholeRef" class="pixel-canvas" width="36" height="36" aria-hidden="true"></canvas>
            </div>
            <div>
              <strong>Buraco em toda a calçada:</strong> denunciar (+35 pts) vira um <strong>canteiro de obra</strong> sinalizado que desvia você para a rua sem dano.
            </div>
          </div>
          <div class="instr-item">
            <div class="instr-icon">
              <canvas ref="iconTactileRef" class="pixel-canvas" width="36" height="36" aria-hidden="true"></canvas>
            </div>
            <div>
              <strong>Piso tátil:</strong> amarelo direcional. Falha ausente/quebrada (+30 pts para reparar).
              <strong>Baixa visão:</strong> passar sem registrar tira <strong>-15 pts / -3s</strong>.
            </div>
          </div>
          <div class="instr-item">
            <div class="instr-icon">
              <canvas ref="iconPessoaTatilRef" class="pixel-canvas" width="36" height="36" aria-hidden="true"></canvas>
            </div>
            <div>
              <strong>Pessoa no piso tátil (baixa visão):</strong> sem registro no Multei. Desvie pela rua para passar!
            </div>
          </div>
          <div class="instr-item">
            <div class="instr-icon">
              <canvas ref="iconClockRef" class="pixel-canvas" width="36" height="36" aria-hidden="true"></canvas>
            </div>
            <div>
              <strong>Bônus de tempo:</strong> quando faltar menos de 1 minuto, colete o <strong>relógio</strong> para ganhar <strong>+5s</strong>.
            </div>
          </div>
        </div>
        <button
          type="button"
          class="mr-btn mr-btn-primary mr-btn-full"
          data-modal-initial-focus
          @click="handlePlayAfterInstructions"
        >
          ▶ Começar!
        </button>
      </div>
    </div>

    <!-- 5. TELA DE FIM DE JOGO -->
    <div
      v-show="gameMode === 'GAMEOVER'"
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="endTitle"
    >
      <div ref="gameOverModalRef" class="modal-card">
        <span class="mr-badge">{{ endVictory ? 'Tempo concluído!' : 'Fim de partida' }}</span>
        <h2 id="endTitle">{{ endVictory ? 'Você completou os 2 minutos!' : 'Fim do rolê!' }}</h2>
        <p>Relatório do seu rolê — cada registro ajuda a construir uma cidade mais acessível.</p>

        <div class="highscore-banner" :class="{ 'is-new-record': isNewPersonalBest }">
          <span v-if="isNewPersonalBest" class="new-record-pill">🏆 Novo recorde pessoal</span>
          <div class="highscore-row">
            <span class="highscore-label">
              <span v-if="!isNewPersonalBest" aria-hidden="true">🏆 </span>Recorde pessoal
            </span>
            <strong class="highscore-score tabular-nums">{{ personalBest }} pts</strong>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-box">
            <strong class="tabular-nums">{{ finalStats.score }} pts</strong>
            <span>Pontuação total</span>
          </div>
          <div class="stat-box">
            <strong class="tabular-nums">{{ finalStats.distance }}m</strong>
            <span>Distância alcançada</span>
          </div>
          <div class="stat-box">
            <strong class="tabular-nums">{{ finalStats.mobCount }}</strong>
            <span>Mobilidade urbana</span>
          </div>
          <div class="stat-box">
            <strong class="tabular-nums">{{ finalStats.trafCount }}</strong>
            <span>Infrações de trânsito</span>
          </div>
        </div>

        <p class="final-wrong-text" :class="{ 'is-clean': finalStats.wrongCount === 0 }">
          {{ finalWrongMessage }}
        </p>

        <div class="end-actions">
          <a
            :id="gameMode === 'GAMEOVER' ? 'multei-run-link-site' : undefined"
            href="https://www.valepcd.com.br/multei"
            target="_blank"
            rel="noopener noreferrer"
            class="mr-btn mr-btn-gold multei-run-link-site"
            @click="handleGoToSite('tela_final')"
          >
            🌐 Acessar o Multei real (valepcd.com.br/multei)
          </a>
          <button
            id="multei-run-btn-compartilhar"
            type="button"
            class="mr-btn mr-btn-primary"
            @click="handleShareResult"
          >
            📣 Compartilhar resultado
          </button>
          <button
            :id="gameMode === 'GAMEOVER' ? 'multei-run-btn-iniciar' : undefined"
            type="button"
            class="mr-btn mr-btn-outline mr-btn-sm multei-run-btn-iniciar"
            :disabled="replayCountdown > 0"
            @click="handleReplay"
          >
            {{ replayCountdown > 0 ? `↻ Jogar novamente (${replayCountdown}s)` : '↻ Jogar novamente' }}
          </button>
          <button type="button" class="mr-btn mr-btn-outline mr-btn-sm" @click="handleBackHome">
            ⌂ Voltar à tela inicial
          </button>
        </div>
        <div class="copy-feedback" role="status" aria-live="polite">{{ copyFeedback }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useModalAccessibility } from '~/composables/useModalAccessibility';
import { createMulteiRunAudio, type MulteiRunAudioController } from '~/utils/multeiRunAudio';
import {
  MULTEI_RUN_GENDERS,
  MULTEI_RUN_PROFILES,
  renderHomeHeroCanvas,
  renderSelectPreviewCanvas,
  renderInstructionIconCanvases,
  renderMulteiRunFrame,
  type MulteiRunGender,
  type MulteiRunProfile,
  type MulteiRunObstacle,
  type MulteiRunEngineState
} from '~/utils/multeiRunSprites';

type GameMode = 'HOME' | 'SELECT' | 'INSTR' | 'PLAYING' | 'GAMEOVER';

const gameMode = ref<GameMode>('HOME');
const selectedGender = ref<MulteiRunGender>(MULTEI_RUN_GENDERS[0]!);
const selectedProfile = ref<MulteiRunProfile>(MULTEI_RUN_PROFILES[0]!);

const musicEnabled = ref(true);
const sfxEnabled = ref(true);
const toastMessage = ref('');
const toastVisible = ref(false);
const endVictory = ref(false);
const replayCountdown = ref(0);
const copyFeedback = ref('');
const HIGH_SCORE_STORAGE_KEY = 'multei_run_high_score';
const personalBest = ref(0);
const isNewPersonalBest = ref(false);

const readStoredHighScore = (): number => {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
};

const saveStoredHighScore = (score: number) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.max(0, Math.floor(score))));
  } catch {
    // Ignora falhas de armazenamento (modo privado ou bloqueio de storage)
  }
};

const hud = reactive({
  lives: 3,
  timeLeft: 120,
  score: 0,
  mobCount: 0,
  trafCount: 0
});

const finalStats = reactive({
  score: 0,
  distance: 0,
  mobCount: 0,
  trafCount: 0,
  wrongCount: 0
});

// Refs de UI e Modais (Focus Trap)
const homeStartBtnRef = ref<HTMLButtonElement | null>(null);
const instructionsModalRef = ref<HTMLElement | null>(null);
const gameOverModalRef = ref<HTMLElement | null>(null);

// Refs de Canvas
const homeHeroRef = ref<HTMLCanvasElement | null>(null);
const selectPreviewRef = ref<HTMLCanvasElement | null>(null);
const canvasWrapRef = ref<HTMLElement | null>(null);
const gameCanvasRef = ref<HTMLCanvasElement | null>(null);
const iconCredRef = ref<HTMLCanvasElement | null>(null);
const iconRampRef = ref<HTMLCanvasElement | null>(null);
const iconStairsRampRef = ref<HTMLCanvasElement | null>(null);
const iconPotholeRef = ref<HTMLCanvasElement | null>(null);
const iconFullPotholeRef = ref<HTMLCanvasElement | null>(null);
const iconTactileRef = ref<HTMLCanvasElement | null>(null);
const iconPessoaTatilRef = ref<HTMLCanvasElement | null>(null);
const iconClockRef = ref<HTMLCanvasElement | null>(null);

const isInstrModalOpen = computed(() => gameMode.value === 'INSTR');
const isGameOverModalOpen = computed(() => gameMode.value === 'GAMEOVER');
const isAnyModalOpen = computed(() => isInstrModalOpen.value || isGameOverModalOpen.value);

const isGameScreenVisible = computed(
  () => gameMode.value === 'INSTR' || gameMode.value === 'PLAYING' || gameMode.value === 'GAMEOVER'
);

const heartsText = computed(() => {
  let out = '';
  for (let i = 0; i < 3; i++) {
    out += i < hud.lives ? '❤️' : '🖤';
  }
  return out;
});

const timerText = computed(() => {
  const secs = Math.max(0, Math.ceil(hud.timeLeft));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
});

const finalWrongMessage = computed(() =>
  finalStats.wrongCount > 0
    ? `Atenção: ${finalStats.wrongCount} registro(s) incorreto(s) em local regular ou acessível.`
    : 'Excelente! Nenhum registro incorreto em local regular!'
);

// Estado mutável de alta frequência (60fps) mantido fora da reatividade do Vue
const createInitialEngineState = (): MulteiRunEngineState => ({
  timeLeft: 120,
  lives: 3,
  score: 0,
  distance: 0,
  mobCount: 0,
  trafCount: 0,
  wrongCount: 0,
  speed: 190,
  scrollX: 0,
  lane: 0,
  sidewalkLevel: 0,
  onStairs: false,
  onRamp: false,
  stairDir: null,
  stairProgress: 0,
  curbTransitionTimer: 0,
  invulnTimer: 0,
  reportFlash: 0,
  reportPendingTimer: 0,
  reportPendingTarget: null,
  animTime: 0,
  stepAccum: 0,
  obstacles: [],
  traffic: [],
  bonuses: [],
  popups: [],
  spawnTimer: 1.0,
  trafficTimer: 1.6,
  bonusTimer: 3.5
});

let state: MulteiRunEngineState = createInitialEngineState();
let gCtx: CanvasRenderingContext2D | null = null;
let canvasW = 640;
let canvasH = 340;
let rafId: number | null = null;
let lastTime = 0;
let replayCountdownTimer: ReturnType<typeof setInterval> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let resizeObserver: ResizeObserver | null = null;
let audio: MulteiRunAudioController | null = null;
const pendingSfxTimers = new Set<ReturnType<typeof setTimeout>>();

const scheduleSfxTimer = (fn: () => void, ms: number) => {
  const id = setTimeout(() => {
    pendingSfxTimers.delete(id);
    fn();
  }, ms);
  pendingSfxTimers.add(id);
};

const clearReplayCountdown = () => {
  if (replayCountdownTimer) {
    clearInterval(replayCountdownTimer);
    replayCountdownTimer = null;
  }
};

const showToast = (msg: string) => {
  toastMessage.value = msg;
  toastVisible.value = true;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastVisible.value = false;
    toastTimer = null;
  }, 2100);
};

const syncHud = () => {
  hud.lives = state.lives;
  hud.timeLeft = state.timeLeft;
  hud.score = state.score;
  hud.mobCount = state.mobCount;
  hud.trafCount = state.trafCount;
};

const renderCanvas = () => {
  if (!gCtx) return;
  renderMulteiRunFrame(gCtx, canvasW, canvasH, state, selectedGender.value, selectedProfile.value);
};

const resizeGameCanvas = () => {
  const canvas = gameCanvasRef.value;
  const wrap = canvasWrapRef.value;
  if (!canvas || !wrap) return;
  if (!gCtx) {
    gCtx = canvas.getContext('2d');
  }
  if (!gCtx) return;
  const rect = wrap.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const w = Math.max(300, Math.round(rect.width));
  const h = Math.max(240, Math.round(rect.height));
  canvas.width = w;
  canvas.height = h;
  canvasW = w;
  canvasH = h;
  gCtx.imageSmoothingEnabled = false;
  renderCanvas();
};

const renderAllInstructionIcons = () => {
  renderInstructionIconCanvases({
    cred: iconCredRef.value,
    ramp: iconRampRef.value,
    stairsRamp: iconStairsRampRef.value,
    pothole: iconPotholeRef.value,
    fullPothole: iconFullPotholeRef.value,
    tactile: iconTactileRef.value,
    pessoaTatil: iconPessoaTatilRef.value,
    clock: iconClockRef.value
  });
};

const resetGame = () => {
  state = createInitialEngineState();
  isNewPersonalBest.value = false;
  syncHud();
  resizeGameCanvas();
  renderCanvas();
};

const addPopup = (x: number, y: number, text: string, color: string) => {
  state.popups.push({ x, y, text, color, life: 1.25 });
};

const endGame = (victory: boolean) => {
  gameMode.value = 'GAMEOVER';
  audio?.stopMusic();
  clearReplayCountdown();
  if (victory) audio?.playSfx('win');

  endVictory.value = victory;
  finalStats.score = state.score;
  finalStats.distance = Math.floor(state.distance);
  finalStats.mobCount = state.mobCount;
  finalStats.trafCount = state.trafCount;
  finalStats.wrongCount = state.wrongCount;
  copyFeedback.value = '';

  const previousBest = Math.max(personalBest.value, readStoredHighScore());
  if (state.score > previousBest) {
    personalBest.value = state.score;
    isNewPersonalBest.value = true;
    saveStoredHighScore(state.score);
  } else {
    personalBest.value = previousBest;
    isNewPersonalBest.value = false;
  }

  replayCountdown.value = 5;
  replayCountdownTimer = setInterval(() => {
    replayCountdown.value -= 1;
    if (replayCountdown.value <= 0) {
      replayCountdown.value = 0;
      clearReplayCountdown();
    }
  }, 1000);
};

const takeDamage = (msg: string) => {
  if (state.invulnTimer > 0) return;
  state.lives -= 1;
  state.invulnTimer = 1.6;
  audio?.playSfx('hit');
  showToast(msg);
  syncHud();
  if (state.lives <= 0) {
    endGame(false);
  }
};

const isPlayerAtBlueCrosswalkRamp = (playerX: number): boolean => {
  for (let i = 0; i < state.obstacles.length; i++) {
    const ob = state.obstacles[i]!;
    if (ob.type === 'crosswalk' && ob.hasRamp && playerX >= ob.x - 18 && playerX <= ob.x + ob.w + 18) {
      return true;
    }
  }
  return false;
};

const setLane = (targetLane: 0 | 1) => {
  if (gameMode.value !== 'PLAYING') return;
  if (state.lane !== targetLane) {
    if (targetLane === 1 && state.reportPendingTimer > 0) {
      state.reportPendingTimer = 0;
      state.reportPendingTarget = null;
      showToast('Registro cancelado: volte para a calçada para denunciar.');
    }
    if (selectedProfile.value.id === 'cadeira_rodas' && state.lane === 1 && targetLane === 0) {
      const playerX = Math.max(85, Math.round(canvasW * 0.2));
      if (isPlayerAtBlueCrosswalkRamp(playerX)) {
        state.curbTransitionTimer = 0;
        addPopup(playerX, Math.round(canvasH * 0.42), 'Rampa acessível ✓', '#0F766E');
        showToast('Subida pela rampa!');
      } else {
        state.curbTransitionTimer = 0.65;
      }
    }
    state.lane = targetLane;
    audio?.playSfx('lane');
  }
};

const completeReport = (best: MulteiRunObstacle | null) => {
  if (!best || best.reported) return;
  const playerX = Math.max(85, Math.round(canvasW * 0.2));
  best.reported = true;
  state.reportFlash = 0.35;

  if (best.type === 'pothole') {
    best.covered = true;
    state.score += 25;
    state.mobCount += 1;
    audio?.playSfx('reportMob');
    scheduleSfxTimer(() => audio?.playSfx('wood'), 110);
    addPopup(playerX, Math.round(canvasH * 0.42), '+25 pts • Tampa de madeira', '#0F766E');
    showToast('+25 pts! Buraco tampado com madeira.');
  } else if (best.type === 'buraco_total') {
    best.covered = true;
    state.score += 35;
    state.mobCount += 1;
    audio?.playSfx('reportMob');
    scheduleSfxTimer(() => audio?.playSfx('wood'), 110);
    addPopup(playerX, Math.round(canvasH * 0.42), '+35 pts • Canteiro sinalizado', '#0F766E');
    showToast('+35 pts! Canteiro de obra sinalizado — desvie pela rua.');
  } else if (best.type === 'tactile') {
    best.repaired = true;
    state.score += 30;
    state.mobCount += 1;
    audio?.playSfx('reportMob');
    addPopup(playerX, Math.round(canvasH * 0.42), '+30 pts • Piso tátil', '#0F766E');
    showToast('+30 pts! Falha no piso tátil reparada.');
  } else if (best.type === 'crosswalk') {
    state.score += 30;
    state.mobCount += 1;
    audio?.playSfx('reportMob');
    addPopup(playerX, Math.round(canvasH * 0.42), '+30 pts • Falta de rampa', '#0F766E');
    showToast('+30 pts! Ausência de rampa registrada.');
  } else if (best.type === 'stairs') {
    if (best.hasRamp) {
      state.score = Math.max(0, state.score - 20);
      state.timeLeft = Math.max(0, state.timeLeft - 3);
      state.wrongCount += 1;
      audio?.playSfx('error');
      addPopup(playerX, Math.round(canvasH * 0.42), '-20 pts / -3s', '#D92D20');
      showToast('-20 pts / -3s! Essa rampa com barras já é acessível!');
      if (state.timeLeft <= 0) {
        syncHud();
        endGame(false);
        return;
      }
    } else {
      state.score += 30;
      state.mobCount += 1;
      audio?.playSfx('reportMob');
      addPopup(playerX, Math.round(canvasH * 0.42), '+30 pts • Escadaria', '#0F766E');
      showToast('+30 pts! Escadaria sem rampa registrada.');
    }
  } else if (best.type === 'car') {
    if (best.hasCredential) {
      state.score = Math.max(0, state.score - 20);
      state.timeLeft = Math.max(0, state.timeLeft - 3);
      state.wrongCount += 1;
      audio?.playSfx('error');
      addPopup(playerX, Math.round(canvasH * 0.42), '-20 pts / -3s', '#D92D20');
      showToast('-20 pts / -3s! Esse carro TEM credencial PcD!');
      if (state.timeLeft <= 0) {
        syncHud();
        endGame(false);
        return;
      }
    } else {
      state.score += 15;
      state.trafCount += 1;
      audio?.playSfx('reportTraf');
      addPopup(playerX, Math.round(canvasH * 0.42), '+15 pts • Vaga PcD', '#6B0F6C');
      showToast('+15 pts! Vaga PcD sem credencial registrada.');
    }
  }
  syncHud();
};

const doReport = () => {
  if (gameMode.value !== 'PLAYING') return;
  if (state.reportPendingTimer > 0) return;
  audio?.ensureAudio();

  if (state.lane !== 0) {
    audio?.playSfx('click');
    showToast('Suba para a calçada para denunciar no Multei.');
    return;
  }

  const playerX = Math.max(85, Math.round(canvasW * 0.2));
  let best: MulteiRunObstacle | null = null;
  let bestDist = 230;

  for (let i = 0; i < state.obstacles.length; i++) {
    const ob = state.obstacles[i]!;
    if (ob.reported) continue;
    if (ob.type === 'pessoa_tatil') continue;
    if (ob.type === 'crosswalk' && ob.hasRamp) continue;
    const d = Math.abs(ob.x + ob.w * 0.5 - playerX);
    if (d < bestDist) {
      bestDist = d;
      best = ob;
    }
  }

  if (!best) {
    let nearPessoa = false;
    for (let k = 0; k < state.obstacles.length; k++) {
      const pob = state.obstacles[k]!;
      if (pob.type === 'pessoa_tatil' && Math.abs(pob.x + pob.w * 0.5 - playerX) < 230) {
        nearPessoa = true;
        break;
      }
    }
    audio?.playSfx('click');
    showToast(
      nearPessoa
        ? 'Sem registro • Desvie pela rua.'
        : 'Nenhuma irregularidade por perto para registrar.'
    );
    return;
  }

  const pid = selectedProfile.value.id;
  if (pid === 'braco_sem' || pid === 'braco_com' || pid === 'deficiencia_oculta') {
    state.reportPendingTimer = 0.5;
    state.reportPendingTarget = best;
    audio?.playSfx('click');
    showToast('Registrando no Multei...');
    return;
  }

  completeReport(best);
};

const spawnObstacle = () => {
  const roll = Math.random();
  const x = canvasW + 40;
  if (selectedProfile.value.id === 'baixa_visao' && roll < 0.16) {
    const shirts = ['#0D9488', '#4F46E5', '#D97706', '#E11D48'];
    const hairs = ['#2E1E16', '#4A2618', '#1E1E24'];
    const skins = ['#E0AC84', '#D49A71', '#C6865A'];
    state.obstacles.push({
      type: 'pessoa_tatil',
      x,
      w: 44,
      shirt: shirts[Math.floor(Math.random() * shirts.length)]!,
      hair: hairs[Math.floor(Math.random() * hairs.length)]!,
      skin: skins[Math.floor(Math.random() * skins.length)]!,
      penalized: false
    });
    return;
  }
  if (roll < 0.18) {
    state.obstacles.push({ type: 'pothole', x, w: 58, reported: false, covered: false });
  } else if (roll < 0.32) {
    state.obstacles.push({ type: 'buraco_total', x, w: 72, reported: false, covered: false });
  } else if (roll < 0.5) {
    state.obstacles.push({
      type: 'tactile',
      subtype: Math.random() < 0.5 ? 'missing' : 'broken',
      x,
      w: 68,
      reported: false,
      repaired: false,
      penalized: false
    });
  } else if (roll < 0.67) {
    state.obstacles.push({
      type: 'crosswalk',
      x,
      w: 66,
      hasRamp: Math.random() < 0.4,
      reported: false
    });
  } else if (roll < 0.82) {
    let expectedLevel: 0 | 1 = state.sidewalkLevel;
    for (let k = 0; k < state.obstacles.length; k++) {
      const existing = state.obstacles[k]!;
      if (existing.type === 'stairs' && !existing.passed) {
        expectedLevel = existing.dir === 'up' ? 1 : 0;
      }
    }
    const hasRamp = Math.random() < 0.5;
    state.obstacles.push({
      type: 'stairs',
      x,
      w: hasRamp ? 84 : 76,
      dir: expectedLevel === 0 ? 'up' : 'down',
      hasRamp,
      reported: false,
      passed: false
    });
  } else {
    const colors = ['#E11D48', '#2563EB', '#0D9488', '#D97706', '#4F46E5'];
    state.obstacles.push({
      type: 'car',
      x,
      w: 96,
      hasCredential: Math.random() < 0.42,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      reported: false
    });
  }
};

const spawnTrafficCar = () => {
  const colors = ['#DC2626', '#1D4ED8', '#059669', '#F59E0B', '#6D28D9'];
  state.traffic.push({
    x: canvasW + 60,
    w: 76,
    speed: 110 + Math.random() * 85,
    color: colors[Math.floor(Math.random() * colors.length)]!,
    hit: false
  });
};

const spawnTimeBonus = () => {
  state.bonuses.push({
    x: canvasW + 40,
    lane: Math.random() < 0.55 ? 0 : 1,
    collected: false
  });
};

const updateGame = (dt: number) => {
  if (gameMode.value !== 'PLAYING') return;
  state.animTime += dt;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    syncHud();
    endGame(true);
    return;
  }
  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.curbTransitionTimer > 0) state.curbTransitionTimer = Math.max(0, state.curbTransitionTimer - dt);
  if (state.reportFlash > 0) state.reportFlash = Math.max(0, state.reportFlash - dt);

  if (state.reportPendingTimer > 0) {
    state.reportPendingTimer -= dt;
    if (state.reportPendingTimer <= 0) {
      state.reportPendingTimer = 0;
      const target = state.reportPendingTarget;
      state.reportPendingTarget = null;
      if (state.lane === 0 && target && !target.reported) {
        completeReport(target);
      }
    }
  }

  const playerX = Math.max(85, Math.round(canvasW * 0.2));
  const pid = selectedProfile.value.id;
  let activeElevation: Extract<MulteiRunObstacle, { type: 'stairs' }> | null = null;
  if (state.lane === 0) {
    for (let si = 0; si < state.obstacles.length; si++) {
      const sob = state.obstacles[si]!;
      if (sob.type === 'stairs' && playerX >= sob.x && playerX <= sob.x + sob.w) {
        if (sob.hasRamp || pid !== 'cadeira_rodas') {
          activeElevation = sob;
          break;
        }
      }
    }
  }

  state.onStairs = Boolean(activeElevation && !activeElevation.hasRamp);
  state.onRamp = Boolean(activeElevation && activeElevation.hasRamp);
  state.stairDir = activeElevation ? activeElevation.dir : null;
  state.stairProgress = activeElevation
    ? Math.max(0, Math.min(1, (playerX - activeElevation.x) / activeElevation.w))
    : 0;

  let moveSpeed = state.speed;
  if (pid === 'protese_perna') {
    moveSpeed *= 0.9;
    if (state.onStairs) moveSpeed *= 0.6;
  } else if (pid === 'muleta') {
    moveSpeed *= 0.8;
    if (state.onStairs) moveSpeed *= 0.8;
  } else if (pid === 'nanismo') {
    moveSpeed *= 0.8;
    if (state.onStairs) moveSpeed *= 0.8;
  } else if (pid === 'baixa_visao') {
    if (state.onStairs) moveSpeed *= 0.6;
  } else if (pid === 'cadeira_rodas') {
    if (state.onRamp) {
      moveSpeed *= state.stairDir === 'up' ? 0.6 : 1.1;
    }
    if (state.curbTransitionTimer > 0) moveSpeed *= 0.7;
  } else if (state.onStairs) {
    moveSpeed *= 0.4;
  }

  state.scrollX += moveSpeed * dt;
  state.distance += (moveSpeed * dt) / 14;
  state.stepAccum += dt;
  if (state.stepAccum >= (state.onStairs ? 0.55 : 0.36)) {
    state.stepAccum = 0;
    if (pid !== 'cadeira_rodas') audio?.playSfx('step');
  }

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnObstacle();
    state.spawnTimer = 1.65 + Math.random() * 0.9;
  }

  state.trafficTimer -= dt;
  if (state.trafficTimer <= 0) {
    spawnTrafficCar();
    state.trafficTimer = 2.0 + Math.random() * 1.4;
  }

  if (state.timeLeft < 60 && state.timeLeft > 0) {
    state.bonusTimer -= dt;
    if (state.bonusTimer <= 0) {
      spawnTimeBonus();
      state.bonusTimer = 6.0 + Math.random() * 3.5;
    }
  }

  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const ob = state.obstacles[i]!;
    ob.x -= moveSpeed * dt;
    const overlap = ob.x < playerX + 18 && ob.x + ob.w > playerX - 18;
    if (overlap) {
      if (ob.type === 'pothole' && state.lane === 0 && !ob.covered) {
        takeDamage('Buraco na calçada! Denuncie no Multei para tampar.');
      } else if (ob.type === 'buraco_total' && state.lane === 0) {
        if (!ob.covered) {
          takeDamage('Buraco em toda a calçada! Desvie pela rua ou denuncie no Multei.');
        } else {
          showToast('Canteiro de obra sinalizado! Contorne pela rua.');
        }
        state.lane = 1;
      } else if (ob.type === 'pessoa_tatil' && state.lane === 0 && !ob.penalized) {
        ob.penalized = true;
        state.score = Math.max(0, state.score - 10);
        state.timeLeft = Math.max(0, state.timeLeft - 2);
        state.invulnTimer = 0.85;
        state.lane = 1;
        audio?.playSfx('hit');
        addPopup(playerX, Math.round(canvasH * 0.42), 'Desvie! • Pessoa no piso tátil', '#D92D20');
        showToast('Pessoa parada no piso tátil! Desvie pela rua (-10 pts / -2s).');
        if (state.timeLeft <= 0) {
          syncHud();
          endGame(false);
          return;
        }
        syncHud();
      } else if (
        ob.type === 'tactile' &&
        state.lane === 0 &&
        !ob.repaired &&
        !ob.penalized &&
        pid === 'baixa_visao'
      ) {
        ob.penalized = true;
        state.score = Math.max(0, state.score - 15);
        state.timeLeft = Math.max(0, state.timeLeft - 3);
        state.invulnTimer = 0.8;
        audio?.playSfx('error');
        addPopup(playerX, Math.round(canvasH * 0.42), '-15 pts / -3s • Piso tátil', '#D92D20');
        showToast('-15 pts / -3s! Falha no piso tátil sem registro.');
        if (state.timeLeft <= 0) {
          syncHud();
          endGame(false);
          return;
        }
        syncHud();
      } else if (ob.type === 'stairs' && !ob.hasRamp && !ob.passed && state.lane === 0 && pid === 'cadeira_rodas') {
        ob.passed = true;
        state.lane = 1;
        showToast('Escadaria sem rampa! Contorne pela rua.');
      }
    }

    if (ob.type === 'stairs' && !ob.passed && (ob.hasRamp || pid !== 'cadeira_rodas') && ob.x + ob.w < playerX) {
      ob.passed = true;
      if (state.lane === 0) state.sidewalkLevel = ob.dir === 'up' ? 1 : 0;
    }

    if (ob.x + ob.w < -40) state.obstacles.splice(i, 1);
  }

  for (let j = state.traffic.length - 1; j >= 0; j--) {
    const tc = state.traffic[j]!;
    tc.x -= (moveSpeed + tc.speed) * dt;
    if (!tc.hit && state.lane === 1 && tc.x < playerX + 16 && tc.x + tc.w > playerX - 16) {
      tc.hit = true;
      takeDamage('Cuidado com o trânsito! Suba para a calçada.');
    }
    if (tc.x + tc.w < -60) state.traffic.splice(j, 1);
  }

  for (let b = state.bonuses.length - 1; b >= 0; b--) {
    const bn = state.bonuses[b]!;
    bn.x -= moveSpeed * dt;
    if (!bn.collected && bn.lane === state.lane && Math.abs(bn.x - playerX) < 30) {
      bn.collected = true;
      state.timeLeft = Math.min(120, state.timeLeft + 5);
      audio?.playSfx('bonus');
      addPopup(
        playerX,
        bn.lane === 0 ? Math.round(canvasH * 0.42) : Math.round(canvasH * 0.68),
        '+5s!',
        '#16A34A'
      );
      showToast('Bônus de tempo! +5 segundos!');
    }
    if (bn.collected || bn.x < -50) state.bonuses.splice(b, 1);
  }

  for (let p = state.popups.length - 1; p >= 0; p--) {
    state.popups[p]!.y -= 34 * dt;
    state.popups[p]!.life -= dt;
    if (state.popups[p]!.life <= 0) state.popups.splice(p, 1);
  }

  syncHud();
};

const tickLoop = (now: number) => {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  if (gameMode.value === 'PLAYING') {
    updateGame(dt);
    renderCanvas();
  }
  rafId = window.requestAnimationFrame(tickLoop);
};

// Analytics (GA4 G-4QRMKWNJ8S + dataLayer para GTM)
const GA4_MEASUREMENT_ID = 'G-4QRMKWNJ8S';

const trackGameEvent = (
  eventName: string,
  params?: Record<string, string | number | boolean>
) => {
  if (typeof window === 'undefined') return;
  try {
    const win = window as Window & {
      dataLayer?: Array<Record<string, unknown>>;
      gtag?: (...args: unknown[]) => void;
    };
    win.dataLayer = win.dataLayer || [];
    win.dataLayer.push({
      event: eventName,
      ...(params || {})
    });
    if (typeof win.gtag === 'function') {
      win.gtag('event', eventName, {
        ...(params || {}),
        send_to: GA4_MEASUREMENT_ID
      });
    }
  } catch {
    // Nunca interrompe a experiência do jogo se bloqueadores impedirem analytics
  }
};

const handleGoToSite = (origem: 'tela_inicial' | 'tela_final') => {
  trackGameEvent('multei_run_ir_para_site', {
    origem,
    link_url: 'https://www.valepcd.com.br/multei'
  });
};

// Ações de navegação e controles
const handleHomeStart = async () => {
  trackGameEvent('multei_run_iniciar_jogo', { origem: 'tela_inicial' });
  audio?.ensureAudio();
  audio?.playSfx('click');
  audio?.startMusic();
  gameMode.value = 'SELECT';
  await nextTick();
  renderSelectPreviewCanvas(selectPreviewRef.value, selectedGender.value, selectedProfile.value);
};

const selectGender = (gender: MulteiRunGender) => {
  selectedGender.value = gender;
  audio?.playSfx('click');
  renderSelectPreviewCanvas(selectPreviewRef.value, selectedGender.value, selectedProfile.value);
};

const selectProfile = (profile: MulteiRunProfile) => {
  selectedProfile.value = profile;
  audio?.playSfx('click');
  renderSelectPreviewCanvas(selectPreviewRef.value, selectedGender.value, selectedProfile.value);
};

const handleConfirmCharacter = async () => {
  audio?.ensureAudio();
  audio?.playSfx('click');
  gameMode.value = 'INSTR';
  await nextTick();
  resetGame();
  renderAllInstructionIcons();
};

const handlePlayAfterInstructions = () => {
  audio?.ensureAudio();
  audio?.playSfx('click');
  audio?.startMusic();
  gameMode.value = 'PLAYING';
  lastTime = performance.now();
};

const handleOpenHelp = async () => {
  if (gameMode.value === 'PLAYING') {
    gameMode.value = 'INSTR';
    await nextTick();
    renderAllInstructionIcons();
  }
};

const toggleMusic = () => {
  audio?.ensureAudio();
  musicEnabled.value = !musicEnabled.value;
  audio?.setMusicEnabled(musicEnabled.value);
};

const toggleSfx = () => {
  sfxEnabled.value = !sfxEnabled.value;
  audio?.setSfxEnabled(sfxEnabled.value);
  if (sfxEnabled.value) {
    audio?.ensureAudio();
    audio?.playSfx('click');
  }
};

const handleShareResult = async () => {
  trackGameEvent('multei_run_compartilhar_resultado', {
    pontuacao: finalStats.score,
    novo_recorde: isNewPersonalBest.value
  });

  const text =
    `Fiz ${finalStats.score} pontos no Multei Run! ` +
    `Registrei ${finalStats.mobCount} barreira(s) de mobilidade urbana e ` +
    `${finalStats.trafCount} infração(ões) em vaga PcD. ` +
    `Na vida real, registre em: www.valepcd.com.br/multei — ` +
    `Jogue também: www.valepcd.com.br/multei/game`;

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    copyFeedback.value = 'Resultado copiado! Agora é só colar e compartilhar.';
  } catch {
    copyFeedback.value = text;
  }
};

const handleReplay = async () => {
  if (replayCountdown.value > 0) return;
  trackGameEvent('multei_run_iniciar_jogo', { origem: 'jogar_novamente' });
  clearReplayCountdown();
  audio?.ensureAudio();
  audio?.playSfx('click');
  gameMode.value = 'PLAYING';
  await nextTick();
  resetGame();
  audio?.startMusic();
  lastTime = performance.now();
};

const handleBackHome = async () => {
  clearReplayCountdown();
  audio?.stopMusic();
  replayCountdown.value = 0;
  gameMode.value = 'HOME';
  await nextTick();
  renderHomeHeroCanvas(homeHeroRef.value);
  await nextTick();
  homeStartBtnRef.value?.focus();
};

useModalAccessibility({
  modalRef: instructionsModalRef,
  isOpen: isInstrModalOpen,
  canClose: () => true,
  onRequestClose: () => {
    handlePlayAfterInstructions();
    return 'closed';
  }
});

useModalAccessibility({
  modalRef: gameOverModalRef,
  isOpen: isGameOverModalOpen,
  canClose: () => false,
  onRequestClose: () => 'subview'
});

const onWindowKeydown = (e: KeyboardEvent) => {
  if (gameMode.value !== 'PLAYING') return;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
    e.preventDefault();
    setLane(0);
  } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
    e.preventDefault();
    setLane(1);
  } else if (e.key === ' ' || e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
    e.preventDefault();
    doReport();
  }
};

onMounted(() => {
  personalBest.value = readStoredHighScore();
  audio = createMulteiRunAudio({
    shouldPauseMusic: () => gameMode.value === 'GAMEOVER'
  });
  audio.setMusicEnabled(musicEnabled.value);
  audio.setSfxEnabled(sfxEnabled.value);

  renderHomeHeroCanvas(homeHeroRef.value);
  renderSelectPreviewCanvas(selectPreviewRef.value, selectedGender.value, selectedProfile.value);

  window.addEventListener('resize', resizeGameCanvas);
  window.addEventListener('keydown', onWindowKeydown);

  if (typeof ResizeObserver !== 'undefined' && canvasWrapRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (isGameScreenVisible.value) {
        resizeGameCanvas();
      }
    });
    resizeObserver.observe(canvasWrapRef.value);
  }

  lastTime = performance.now();
  rafId = window.requestAnimationFrame(tickLoop);
});

onBeforeUnmount(() => {
  if (rafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  clearReplayCountdown();
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  pendingSfxTimers.forEach((id) => clearTimeout(id));
  pendingSfxTimers.clear();
  audio?.dispose();
  audio = null;

  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', resizeGameCanvas);
    window.removeEventListener('keydown', onWindowKeydown);
  }
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
});
</script>

<style scoped>
.multei-run-root {
  --mr-bg: #fafafc;
  --mr-purple: #6b0f6c;
  --mr-purple-dark: #4a094b;
  --mr-lilac: #efe0f2;
  --mr-gold: #f4b400;
  --mr-gold-dark: #c99200;
  --mr-text: #1e1e24;
  --mr-muted: #5a5568;
  --mr-white: #ffffff;
  --mr-blue: #0057b8;
  --mr-green: #16a34a;
  --mr-red: #d92d20;
  --mr-teal: #0f766e;

  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--mr-bg);
  color: var(--mr-text);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow-x: hidden;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.multei-run-root *,
.multei-run-root *::before,
.multei-run-root *::after {
  box-sizing: border-box;
}

.screen {
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.card {
  width: 100%;
  max-width: 560px;
  background: var(--mr-white);
  border: 3px solid var(--mr-purple);
  border-radius: 22px;
  padding: 20px;
  box-shadow: 0 10px 0 var(--mr-lilac);
  text-align: center;
}

.mr-badge {
  display: inline-block;
  background: var(--mr-lilac);
  color: var(--mr-purple);
  font-weight: 800;
  font-size: 0.78rem;
  padding: 5px 12px;
  border-radius: 999px;
  border: none;
  margin-bottom: 8px;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

h1,
h2,
h3 {
  font-family: inherit;
  margin: 0 0 8px 0;
  color: var(--mr-purple);
  line-height: 1.15;
}

h2 {
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: 0;
}

p {
  font-size: 1rem;
  margin: 0 0 12px 0;
  color: var(--mr-muted);
  line-height: 1.45;
}

.pixel-canvas {
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.mr-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 18px;
  border-radius: 14px;
  border: 3px solid var(--mr-purple-dark);
  font-family: inherit;
  font-weight: 800;
  font-size: 0.96rem;
  cursor: pointer;
  text-decoration: none;
  transition: transform 0.08s ease, box-shadow 0.08s ease;
  box-shadow: 0 4px 0 var(--mr-purple-dark);
  touch-action: manipulation;
}

.mr-btn:focus-visible,
.chip:focus-visible,
.icon-btn:focus-visible,
.ctrl-btn:focus-visible,
.home-link:focus-visible {
  outline: 3px solid var(--mr-gold);
  outline-offset: 2px;
}

.mr-btn:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow: 0 1px 0 var(--mr-purple-dark);
}

.mr-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  box-shadow: none;
  transform: none;
}

.mr-btn-full {
  width: 100%;
}

.btn-confirm-char {
  margin-top: 8px;
}

.mr-btn-primary {
  background: var(--mr-purple);
  color: var(--mr-white);
}

.mr-btn-gold {
  background: var(--mr-gold);
  color: var(--mr-text);
  border-color: var(--mr-gold-dark);
  box-shadow: 0 4px 0 var(--mr-gold-dark);
}

.mr-btn-gold:active:not(:disabled) {
  box-shadow: 0 1px 0 var(--mr-gold-dark);
}

.mr-btn-outline {
  background: var(--mr-white);
  color: var(--mr-purple);
  border-color: var(--mr-purple);
  box-shadow: 0 4px 0 var(--mr-lilac);
}

.mr-btn-sm {
  padding: 9px 14px;
  font-size: 0.85rem;
  border-radius: 11px;
}

/* TELA INICIAL */
.logo-title {
  font-size: clamp(2rem, 6vw, 2.8rem);
  font-weight: 900;
  letter-spacing: 0.04em;
  color: var(--mr-purple);
  text-shadow: 3px 3px 0 var(--mr-gold);
  margin-bottom: 4px;
}

.hero-frame {
  width: 100%;
  max-width: 440px;
  margin: 12px auto 6px;
  border: 3px solid var(--mr-purple);
  border-radius: 16px;
  overflow: hidden;
  background: #9ccbff;
  box-shadow: 0 5px 0 var(--mr-lilac);
}

.home-hero-canvas {
  width: 100%;
  height: auto;
  aspect-ratio: 320 / 160;
}

.home-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
}

.home-link {
  display: inline-block;
  margin-top: 12px;
  color: var(--mr-purple);
  font-weight: 700;
  font-size: 0.86rem;
  text-decoration: underline;
}

/* SELEÇÃO DE PERSONAGEM */
.preview-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--mr-lilac);
  border: 3px solid var(--mr-purple);
  border-radius: 16px;
  padding: 10px;
  margin: 10px auto 12px;
  width: 148px;
  height: 148px;
}

.profile-hint {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--mr-purple);
  min-height: 2.4em;
}

.option-group {
  text-align: left;
  margin-bottom: 12px;
}

.option-label {
  font-weight: 800;
  font-size: 0.78rem;
  color: var(--mr-purple);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 6px;
  display: block;
}

.chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.chip {
  padding: 8px 11px;
  border-radius: 11px;
  border: 2px solid #d3c1d8;
  background: var(--mr-bg);
  color: var(--mr-text);
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
  touch-action: manipulation;
}

.chip.active {
  background: var(--mr-purple);
  color: var(--mr-white);
  border-color: var(--mr-purple-dark);
  box-shadow: 0 2px 0 var(--mr-gold);
}

/* TELA DE JOGO */
.game-screen {
  justify-content: flex-start;
  padding: 10px;
  gap: 10px;
  max-width: 960px;
  margin: 0 auto;
}

.hud {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: var(--mr-white);
  border: 3px solid var(--mr-purple);
  border-radius: 16px;
  padding: 8px 12px;
  box-shadow: 0 4px 0 var(--mr-lilac);
}

.hud-group {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.hearts {
  font-size: 1.05rem;
  letter-spacing: 1px;
}

.hud-stat {
  background: var(--mr-lilac);
  color: var(--mr-purple);
  font-weight: 800;
  font-size: 0.8rem;
  padding: 5px 9px;
  border-radius: 10px;
}

.hud-stat.gold {
  background: var(--mr-gold);
  color: var(--mr-text);
}

.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 2px solid var(--mr-lilac);
  background: var(--mr-white);
  color: var(--mr-purple);
  font-weight: 900;
  font-size: 1rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  touch-action: manipulation;
}

.icon-btn.muted {
  opacity: 0.45;
  background: var(--mr-bg);
  border-color: #d7d1e0;
  color: var(--mr-muted);
}

.canvas-wrap {
  width: 100%;
  height: clamp(270px, 52vh, 420px);
  background: #9ccbff;
  border: 4px solid var(--mr-purple);
  border-radius: 18px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 0 var(--mr-lilac);
}

.game-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.toast {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(30, 30, 36, 0.92);
  color: var(--mr-white);
  padding: 7px 14px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
  white-space: nowrap;
  max-width: 94%;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.18s ease;
}

.toast.show {
  opacity: 1;
}

/* CONTROLES: CALÇADA / RUA / DENUNCIAR NO MULTEI + ATALHOS DE TECLADO */
.controls {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr 1.4fr;
  grid-template-rows: auto auto;
  column-gap: 10px;
  row-gap: 10px;
}

.ctrl-col {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}

@supports (grid-template-rows: subgrid) {
  .ctrl-col {
    display: grid;
    grid-row: span 2;
    grid-template-rows: subgrid;
    gap: 10px;
  }
}

.ctrl-btn {
  width: 100%;
  min-height: 64px;
  padding: 14px 10px;
  border-radius: 16px;
  border: 3px solid var(--mr-purple-dark);
  background: var(--mr-white);
  color: var(--mr-purple);
  font-weight: 900;
  font-size: 0.92rem;
  box-shadow: 0 5px 0 var(--mr-purple-dark);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  touch-action: manipulation;
}

.ctrl-btn:active {
  transform: translateY(3px);
  box-shadow: 0 2px 0 var(--mr-purple-dark);
}

.ctrl-btn.report {
  background: var(--mr-gold);
  color: var(--mr-text);
  border-color: var(--mr-gold-dark);
  box-shadow: 0 5px 0 var(--mr-gold-dark);
}

.ctrl-btn.report:active {
  box-shadow: 0 2px 0 var(--mr-gold-dark);
}

.ctrl-shortcut {
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.ctrl-shortcut-visual {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--mr-muted);
  line-height: 1.2;
}

.ctrl-shortcut kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  padding: 2px 6px;
  border-radius: 6px;
  border: 1.5px solid #c9b5d1;
  border-bottom-width: 3px;
  background: var(--mr-white);
  color: var(--mr-purple-dark);
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 800;
  line-height: 1.15;
}

.shortcut-sep {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--mr-muted);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* MODAIS */
:global(html.multei-modal-scroll-locked),
:global(body.multei-modal-scroll-locked) {
  overflow: hidden;
}

.modal-card h2[tabindex='-1']:focus:not(:focus-visible) {
  outline: none;
}

.modal-card h2[tabindex='-1']:focus-visible {
  outline: 3px solid var(--mr-gold);
  outline-offset: 4px;
  border-radius: 8px;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(30, 30, 36, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  z-index: 50;
}

.modal-card {
  width: 100%;
  max-width: 520px;
  max-height: 92vh;
  max-height: 92dvh;
  overflow-y: auto;
  background: var(--mr-white);
  border: 4px solid var(--mr-purple);
  border-radius: 22px;
  padding: 20px;
  box-shadow: 0 10px 0 rgba(107, 15, 108, 0.25);
  text-align: center;
}

.instr-lead {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--mr-purple);
  background: var(--mr-lilac);
  border-radius: 10px;
  padding: 7px 10px;
  margin: 4px 0 10px;
}

.instr-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  text-align: left;
  margin: 12px 0 16px;
}

.instr-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--mr-bg);
  border: 2px solid var(--mr-lilac);
  border-radius: 12px;
  padding: 8px 10px;
  font-size: 0.84rem;
  line-height: 1.3;
  color: var(--mr-text);
}

.instr-icon {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: var(--mr-white);
  border: 2px solid var(--mr-purple);
  display: flex;
  align-items: center;
  justify-content: center;
}

.highscore-banner {
  background: var(--mr-bg);
  border: 2px solid var(--mr-lilac);
  border-radius: 14px;
  padding: 10px 14px;
  margin: 10px 0 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.highscore-banner.is-new-record {
  background: #fff8db;
  border-color: var(--mr-gold-dark);
  box-shadow: 0 3px 0 var(--mr-gold);
}

.new-record-pill {
  display: inline-block;
  background: var(--mr-gold);
  color: var(--mr-text);
  font-weight: 900;
  font-size: 0.78rem;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  padding: 4px 12px;
  border-radius: 999px;
  border: 2px solid var(--mr-gold-dark);
}

.highscore-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.highscore-label {
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--mr-muted);
}

.highscore-banner.is-new-record .highscore-label {
  color: var(--mr-text);
}

.highscore-score {
  font-size: 1.1rem;
  font-weight: 900;
  color: var(--mr-purple);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin: 12px 0;
}

.stat-box {
  background: var(--mr-lilac);
  border-radius: 12px;
  padding: 10px;
  text-align: center;
}

.stat-box strong {
  display: block;
  font-size: 1.3rem;
  color: var(--mr-purple);
}

.stat-box span {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--mr-text);
}

.final-wrong-text {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--mr-red);
}

.final-wrong-text.is-clean {
  color: var(--mr-green);
}

.end-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.copy-feedback {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--mr-green);
  min-height: 1.2em;
  margin-top: 6px;
  user-select: text;
}
</style>
