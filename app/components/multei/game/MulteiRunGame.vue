<template>
  <div class="multei-run-root" :style="{ '--scene-ratio': `${sceneW} / ${SCENE_H}` }">
    <!-- 1. TELA INICIAL -->
    <section
      v-show="gameMode === 'HOME'"
      class="screen home-screen"
      aria-labelledby="multei-run-logo"
      :inert="isAnyModalOpen"
      :aria-hidden="isAnyModalOpen ? 'true' : undefined"
    >
      <div class="home-scene">
        <canvas
          ref="heroCanvasRef"
          class="pixel-canvas scene-canvas"
          role="img"
          aria-label="Cena em pixel art: pessoa com baixa visão e bengala caminhando pela calçada com piso tátil, com prédios, carros estacionados e vagas PcD sinalizadas ao fundo"
        ></canvas>
        <button
          type="button"
          class="hud-btn home-music-btn"
          :class="{ muted: !homeMusicOn }"
          :aria-pressed="homeMusicOn ? 'true' : 'false'"
          :aria-label="homeMusicOn ? 'Desligar a música' : 'Ligar a música'"
          :title="homeMusicOn ? 'Desligar a música' : 'Ligar a música'"
          @click="toggleHomeMusic"
        >
          <MulteiRunIcon :name="homeMusicOn ? 'music' : 'music-off'" :size="18" />
        </button>
      </div>
      <div class="card home-card">
        <h1 id="multei-run-logo" class="logo-title">Multei Run</h1>
        <p class="home-byline">Uma iniciativa Vale PcD</p>
        <p class="home-lead">
          Percorra a calçada, identifique barreiras de acessibilidade e carros sem credencial em vagas PcD, e registre tudo no Multei.
        </p>
        <div class="home-actions">
          <button
            :id="gameMode === 'HOME' ? 'multei-run-btn-iniciar' : undefined"
            ref="homeStartBtnRef"
            type="button"
            class="mr-btn mr-btn-primary multei-run-btn-iniciar"
            @click="handleHomeStart"
          >
            <MulteiRunIcon name="play" :size="18" />
            Iniciar
          </button>
          <a
            :id="gameMode === 'HOME' ? 'multei-run-link-site' : undefined"
            href="https://www.valepcd.com.br/multei"
            target="_blank"
            rel="noopener noreferrer"
            class="mr-btn mr-btn-gold multei-run-link-site"
            @click="handleGoToSite('tela_inicial')"
          >
            <MulteiRunIcon name="globe" :size="18" />
            Ir para o site
          </a>
        </div>
        <a href="https://www.valepcd.com.br/multei/sobre" target="_blank" rel="noopener noreferrer" class="home-link">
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
      <div class="card select-card">
        <div class="select-head">
          <button ref="selectBackBtnRef" type="button" class="mr-btn mr-btn-outline mr-btn-sm select-back" @click="handleSelectBack">
            <MulteiRunIcon name="arrow-left" :size="16" />
            Voltar
          </button>
          <h2 id="multei-run-select-title">Monte seu personagem</h2>
        </div>
        <div class="select-layout">
          <div class="preview-column">
            <div class="preview-stage">
              <canvas
                ref="previewCanvasRef"
                class="pixel-canvas preview-canvas"
                role="img"
                :aria-label="`Prévia do personagem: ${selectedGender.label}, ${selectedSkin.label.toLowerCase()}, ${selectedProfile.label}`"
              ></canvas>
            </div>
            <p class="profile-hint">{{ selectedProfile.hint }}</p>
          </div>

          <div class="options-column">
            <div class="option-group">
              <span id="mr-gender-label" class="option-label">Gênero</span>
              <div class="chip-grid" role="group" aria-labelledby="mr-gender-label">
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
              <span id="mr-skin-label" class="option-label">Tom de pele</span>
              <div class="skin-grid" role="group" aria-labelledby="mr-skin-label">
                <button
                  v-for="skin in MULTEI_RUN_SKINS"
                  :key="skin.id"
                  type="button"
                  class="skin-swatch"
                  :class="{ active: selectedSkin.id === skin.id }"
                  :style="{ '--swatch': skin.color }"
                  :aria-pressed="selectedSkin.id === skin.id ? 'true' : 'false'"
                  :aria-label="skin.label"
                  :title="skin.label"
                  @click="selectSkin(skin)"
                ></button>
              </div>
            </div>

            <div class="option-group">
              <span id="mr-profile-label" class="option-label">Deficiência ou recurso</span>
              <div class="chip-grid" role="group" aria-labelledby="mr-profile-label">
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
          </div>
        </div>

        <p v-if="loadError" class="load-error" role="alert">{{ loadError }}</p>
        <button
          type="button"
          class="mr-btn mr-btn-primary mr-btn-full btn-confirm-char"
          :disabled="isLoadingAssets"
          :aria-busy="isLoadingAssets ? 'true' : 'false'"
          @click="handleConfirmCharacter"
        >
          {{ isLoadingAssets ? 'Carregando a cidade…' : 'Jogar' }}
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
      <div ref="canvasWrapRef" class="canvas-wrap" :class="{ 'is-ended': gameMode === 'GAMEOVER' }">
        <canvas ref="gameCanvasRef" class="pixel-canvas scene-canvas" role="img" :aria-label="sceneAriaLabel"></canvas>

        <div class="hud">
          <div class="hud-group">
            <span class="hud-pill hud-lives" role="img" :aria-label="`${hud.lives} de 3 vidas`">
              <MulteiRunIcon
                v-for="n in 3"
                :key="n"
                name="heart"
                :size="15"
                :stroke-width="2.2"
                :filled="n <= hud.lives"
                :class="n <= hud.lives ? 'heart-on' : 'heart-off'"
              />
            </span>
            <span class="hud-pill tabular-nums" :class="{ 'is-urgent': hud.timeLeft <= 15 }">
              <span class="sr-only">Tempo restante: </span>{{ timerText }}
            </span>
          </div>
          <div class="hud-group">
            <span class="hud-pill hud-score tabular-nums">{{ hud.score }} pts</span>
            <span class="hud-pill tabular-nums hud-optional">
              <abbr title="Mobilidade urbana">Mob</abbr> {{ hud.mobCount }}
            </span>
            <span class="hud-pill tabular-nums hud-optional">
              <abbr title="Infrações de trânsito">Trân</abbr> {{ hud.trafCount }}
            </span>
            <button type="button" class="hud-btn" aria-label="Guia rápido" title="Guia rápido" @click="handleOpenHelp">
              <MulteiRunIcon name="help" :size="18" />
            </button>
            <button
              type="button"
              class="hud-btn"
              :class="{ muted: !musicEnabled }"
              aria-label="Música"
              :aria-pressed="musicEnabled ? 'true' : 'false'"
              title="Música"
              @click="toggleMusic"
            >
              <MulteiRunIcon :name="musicEnabled ? 'music' : 'music-off'" :size="18" />
            </button>
            <button
              type="button"
              class="hud-btn"
              :class="{ muted: !sfxEnabled }"
              aria-label="Efeitos sonoros"
              :aria-pressed="sfxEnabled ? 'true' : 'false'"
              title="Efeitos sonoros"
              @click="toggleSfx"
            >
              <MulteiRunIcon :name="sfxEnabled ? 'volume' : 'volume-off'" :size="18" />
            </button>
          </div>
        </div>

        <div class="toast" :class="{ show: toastVisible }" role="status" aria-live="polite">
          {{ toastMessage }}
        </div>

        <div v-if="showRotateHint" class="rotate-hint">
          <MulteiRunIcon name="rotate" :size="16" />
          <span>Gire o celular para ver mais à frente</span>
          <button type="button" class="rotate-close" aria-label="Fechar aviso" @click="dismissRotateHint">
            <MulteiRunIcon name="close" :size="14" />
          </button>
        </div>
      </div>

      <div class="controls">
        <div class="ctrl-col">
          <button
            type="button"
            class="ctrl-btn"
            :class="{ 'is-current': currentLane === 0 }"
            aria-keyshortcuts="ArrowUp W"
            aria-describedby="mr-shortcut-up"
            @click="setLane(0)"
          >
            <MulteiRunIcon name="arrow-up" :size="20" :stroke-width="2.6" />
            <span>Piso tátil</span>
          </button>
          <div id="mr-shortcut-up" class="ctrl-shortcut">
            <span class="sr-only">Atalho no teclado: seta para cima ou tecla W</span>
            <span class="ctrl-shortcut-visual" aria-hidden="true">
              <kbd>↑</kbd><span class="shortcut-sep">ou</span><kbd>W</kbd>
            </span>
          </div>
        </div>

        <div class="ctrl-col">
          <button
            type="button"
            class="ctrl-btn"
            :class="{ 'is-current': currentLane === 1 }"
            aria-keyshortcuts="ArrowDown S"
            aria-describedby="mr-shortcut-down"
            @click="setLane(1)"
          >
            <MulteiRunIcon name="arrow-down" :size="20" :stroke-width="2.6" />
            <span>Meio-fio</span>
          </button>
          <div id="mr-shortcut-down" class="ctrl-shortcut">
            <span class="sr-only">Atalho no teclado: seta para baixo ou tecla S</span>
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
            <MulteiRunIcon name="phone" :size="20" :stroke-width="2.4" />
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
    <div v-show="gameMode === 'INSTR'" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="instrTitle">
      <div ref="instructionsModalRef" class="modal-card">
        <h2 id="instrTitle">Guia rápido</h2>
        <p class="instr-lead">
          Troque entre a faixa do <strong>piso tátil</strong> e a do <strong>meio-fio</strong> para contornar obstáculos.
          Denuncie o que estiver perto, na calçada ou nas vagas PcD ao fundo.
        </p>
        <ul class="instr-grid">
          <li v-for="item in guideItems" :key="item.icon" class="instr-item">
            <span class="instr-icon">
              <canvas
                :ref="(el) => setGuideCanvas(item.icon, el)"
                class="pixel-canvas"
                width="40"
                height="40"
                aria-hidden="true"
              ></canvas>
            </span>
            <span><strong>{{ item.title }}</strong> {{ item.text }}</span>
          </li>
        </ul>
        <button
          type="button"
          class="mr-btn mr-btn-primary mr-btn-full"
          data-modal-initial-focus
          @click="handlePlayAfterInstructions"
        >
          <MulteiRunIcon name="play" :size="18" />
          {{ hasStartedRound ? 'Voltar ao jogo' : 'Começar' }}
        </button>
      </div>
    </div>

    <!-- 5. TELA DE FIM DE JOGO -->
    <Transition name="mr-end">
    <div v-show="gameMode === 'GAMEOVER'" class="modal-backdrop end-backdrop" role="dialog" aria-modal="true" aria-labelledby="endTitle">
      <div ref="gameOverModalRef" class="modal-card end-card">
        <h2 id="endTitle">Fim do rolê!</h2>
        <p>
          {{ endVictory ? 'Você chegou ao fim dos 2 minutos.' : 'Suas vidas acabaram.' }}
          Cada registro ajuda a construir uma cidade mais acessível.
        </p>

        <div class="highscore-banner" :class="{ 'is-new-record': isNewPersonalBest }">
          <span v-if="isNewPersonalBest" class="new-record-pill">
            <MulteiRunIcon name="trophy" :size="15" />
            Novo recorde pessoal
          </span>
          <div class="highscore-row">
            <span class="highscore-label">Recorde pessoal</span>
            <strong class="highscore-score tabular-nums">{{ personalBest }} pts</strong>
          </div>
        </div>

        <dl class="stats-grid">
          <div class="stat-box">
            <dt>Pontuação total</dt>
            <dd class="tabular-nums">{{ finalStats.score }} pts</dd>
          </div>
          <div class="stat-box">
            <dt>Distância</dt>
            <dd class="tabular-nums">{{ finalStats.distance }} m</dd>
          </div>
          <div class="stat-box">
            <dt>Mobilidade urbana</dt>
            <dd class="tabular-nums">{{ finalStats.mobCount }}</dd>
          </div>
          <div class="stat-box">
            <dt>Infrações de trânsito</dt>
            <dd class="tabular-nums">{{ finalStats.trafCount }}</dd>
          </div>
        </dl>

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
            <MulteiRunIcon name="globe" :size="18" />
            Acessar o Multei real
          </a>
          <button id="multei-run-btn-compartilhar" type="button" class="mr-btn mr-btn-primary" @click="handleShareResult">
            <MulteiRunIcon name="share" :size="18" />
            Compartilhar resultado
          </button>
          <button
            :id="gameMode === 'GAMEOVER' ? 'multei-run-btn-iniciar' : undefined"
            type="button"
            class="mr-btn mr-btn-outline mr-btn-sm multei-run-btn-iniciar"
            :disabled="replayCountdown > 0"
            @click="handleReplay"
          >
            <MulteiRunIcon name="refresh" :size="16" />
            {{ replayCountdown > 0 ? `Jogar novamente (${replayCountdown}s)` : 'Jogar novamente' }}
          </button>
          <button type="button" class="mr-btn mr-btn-outline mr-btn-sm" @click="handleBackHome">
            <MulteiRunIcon name="home" :size="16" />
            Voltar à tela inicial
          </button>
        </div>
        <div class="copy-feedback" role="status" aria-live="polite">{{ copyFeedback }}</div>
      </div>
    </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue';
import MulteiRunIcon from './MulteiRunIcon.vue';
import { useModalAccessibility } from '~/composables/useModalAccessibility';
import { createMulteiRunAudio, type MulteiRunAudioController } from '~/utils/multeiRunAudio';
import {
  MULTEI_RUN_GENDERS,
  MULTEI_RUN_PROFILES,
  MULTEI_RUN_SKINS,
  NPC_SHEET_KEY,
  SCENE_H,
  SCENE_W_LANDSCAPE,
  SCENE_W_PORTRAIT,
  characterSheetKey,
  type LaneIndex,
  type MulteiRunGender,
  type MulteiRunProfile,
  type MulteiRunSkin
} from '~/utils/multeiRunConfig';
import { CORE_SPRITE_KEYS, loadSprite, preloadSprites } from '~/utils/multeiRunAssets';
import { createRunEngine } from '~/utils/multeiRunEngine';
import {
  renderCharacterPreview,
  renderGuideIcon,
  renderMulteiRun,
  type CharacterLook,
  type GuideIcon
} from '~/utils/multeiRunRenderer';

type GameMode = 'HOME' | 'SELECT' | 'INSTR' | 'PLAYING' | 'GAMEOVER';

const gameMode = ref<GameMode>('HOME');
const selectedGender = ref<MulteiRunGender>(MULTEI_RUN_GENDERS[0]!);
const selectedProfile = ref<MulteiRunProfile>(MULTEI_RUN_PROFILES[0]!);
const selectedSkin = ref<MulteiRunSkin>(MULTEI_RUN_SKINS[1]!);

const musicEnabled = ref(true);
const sfxEnabled = ref(true);
const toastMessage = ref('');
const toastVisible = ref(false);
const endVictory = ref(false);
const replayCountdown = ref(0);
const copyFeedback = ref('');
const isLoadingAssets = ref(false);
const loadError = ref('');
const hasStartedRound = ref(false);
const sceneW = ref(SCENE_W_LANDSCAPE);
const currentLane = ref<LaneIndex>(0);
const rotateHintDismissed = ref(false);
const isTouchDevice = ref(false);

const HIGH_SCORE_STORAGE_KEY = 'multei_run_high_score';
const ROTATE_HINT_KEY = 'multei_run_rotate_hint_dismissed';
const personalBest = ref(0);
const isNewPersonalBest = ref(false);

const readStoredHighScore = (): number => {
  if (typeof window === 'undefined') return 0;
  try {
    const parsed = Number.parseInt(window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY) || '', 10);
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
    // Armazenamento indisponível (modo privado)
  }
};

const hud = reactive({ lives: 3, timeLeft: 120, score: 0, mobCount: 0, trafCount: 0 });
const finalStats = reactive({ score: 0, distance: 0, mobCount: 0, trafCount: 0, wrongCount: 0 });

// Refs de UI
const homeStartBtnRef = ref<HTMLButtonElement | null>(null);
const instructionsModalRef = ref<HTMLElement | null>(null);
const gameOverModalRef = ref<HTMLElement | null>(null);
const heroCanvasRef = ref<HTMLCanvasElement | null>(null);
const previewCanvasRef = ref<HTMLCanvasElement | null>(null);
const canvasWrapRef = ref<HTMLElement | null>(null);
const gameCanvasRef = ref<HTMLCanvasElement | null>(null);
const guideCanvases = new Map<GuideIcon, HTMLCanvasElement>();

const setGuideCanvas = (icon: GuideIcon, el: unknown) => {
  if (el instanceof HTMLCanvasElement) guideCanvases.set(icon, el);
};

const isInstrModalOpen = computed(() => gameMode.value === 'INSTR');
const isGameOverModalOpen = computed(() => gameMode.value === 'GAMEOVER');
const isAnyModalOpen = computed(() => isInstrModalOpen.value || isGameOverModalOpen.value);
const isGameScreenVisible = computed(
  () => gameMode.value === 'INSTR' || gameMode.value === 'PLAYING' || gameMode.value === 'GAMEOVER'
);
const isPortraitScene = computed(() => sceneW.value === SCENE_W_PORTRAIT);
const showRotateHint = computed(
  () => isPortraitScene.value && isTouchDevice.value && !rotateHintDismissed.value && gameMode.value === 'PLAYING'
);

const timerText = computed(() => {
  const secs = Math.max(0, Math.ceil(hud.timeLeft));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
});

const finalWrongMessage = computed(() =>
  finalStats.wrongCount > 0
    ? `Atenção: ${finalStats.wrongCount} registro(s) incorreto(s) em carro com credencial ou em local já acessível.`
    : 'Excelente! Nenhum registro incorreto.'
);

const sceneAriaLabel = computed(
  () =>
    `Calçada em pixel art com ${selectedGender.value.label.toLowerCase()} ${selectedProfile.value.label.toLowerCase()}, na faixa do ${currentLane.value === 0 ? 'piso tátil' : 'meio-fio'}`
);

const look = computed<CharacterLook>(() => ({
  sheetKey: characterSheetKey(selectedGender.value, selectedProfile.value),
  skin: selectedSkin.value.color,
  shirt: selectedGender.value.shirt,
  wheelchair: selectedProfile.value.id === 'cadeira_rodas'
}));

const HERO_LOOK: CharacterLook = {
  sheetKey: 'char_fem_baixa_visao',
  skin: '#5E3A24',
  shirt: '#86007D',
  wheelchair: false
};

const guideItems: Array<{ icon: GuideIcon; title: string; text: string }> = [
  {
    icon: 'pcd',
    title: 'Vaga PcD (placa azul):',
    text: 'carro sem credencial no para-brisa, denuncie (+15) andando pelo piso tátil, a linha de cima, junto da rua. Com credencial, não denuncie (-20 pts e -3s).'
  },
  {
    icon: 'pothole',
    title: 'Buraco:',
    text: 'troque de faixa para contornar ou denuncie (+25) para cobrir com tábua. Só dá para denunciar o que está na sua linha. Passar por cima tira 1 vida.'
  },
  {
    icon: 'hole_full',
    title: 'Buraco na calçada inteira:',
    text: 'bloqueia a passagem até você denunciar (+35). Depois, a travessia é pela tábua, na linha de baixo.'
  },
  {
    icon: 'tactile',
    title: 'Piso tátil quebrado:',
    text: 'denuncie (+30). Com baixa visão, passar por cima sem denunciar tira 1 vida.'
  },
  {
    icon: 'bridge',
    title: 'Passarela só com escada:',
    text: 'bloqueia cadeira de rodas até a denúncia (+30), que instala uma rampa. Passarela com rampa já é acessível: não denuncie (-20 pts e -3s).'
  },
  {
    icon: 'crosswalk',
    title: 'Esquina sem rebaixamento:',
    text: 'bloqueia cadeira de rodas, muleta, prótese e nanismo até a denúncia (+30). Com rebaixamento azul, todo mundo passa.'
  },
  {
    icon: 'scooter',
    title: 'Patinete largado ou lixeira:',
    text: 'patinete largado: contorne ou denuncie (+15). Lixeira só é denúncia em cima do piso tátil (+15); na faixa do meio-fio, contorne. Esbarrar tira 1 vida.'
  },
  {
    icon: 'person',
    title: 'Pessoa parada no piso tátil (baixa visão):',
    text: 'não é denúncia. Contorne pela faixa do meio-fio.'
  },
  {
    icon: 'rider',
    title: 'Patinete andando no piso tátil:',
    text: 'não é denúncia: só dá para desviar pela linha de baixo. Esbarrar tira 1 vida.'
  },
  {
    icon: 'clock',
    title: 'Relógio:',
    text: 'no último minuto, pegue o relógio para ganhar +5s.'
  }
];

// ---------------------------------------------------------------------------
// Toast, analytics e áudio
// ---------------------------------------------------------------------------
let toastTimer: ReturnType<typeof setTimeout> | null = null;
const showToast = (msg: string) => {
  toastMessage.value = msg;
  toastVisible.value = true;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastVisible.value = false;
    toastTimer = null;
  }, 2300);
};

const GA4_MEASUREMENT_ID = 'G-4QRMKWNJ8S';
const trackGameEvent = (eventName: string, params?: Record<string, string | number | boolean>) => {
  if (typeof window === 'undefined') return;
  try {
    const win = window as Window & {
      dataLayer?: Array<Record<string, unknown>>;
      gtag?: (...args: unknown[]) => void;
    };
    win.dataLayer = win.dataLayer || [];
    win.dataLayer.push({ event: eventName, ...(params || {}) });
    if (typeof win.gtag === 'function') {
      win.gtag('event', eventName, { ...(params || {}), send_to: GA4_MEASUREMENT_ID });
    }
  } catch {
    // Bloqueadores de analytics nunca interrompem o jogo
  }
};

const handleGoToSite = (origem: 'tela_inicial' | 'tela_final') => {
  trackGameEvent('multei_run_ir_para_site', { origem, link_url: 'https://www.valepcd.com.br/multei' });
};

let audio: MulteiRunAudioController | null = null;
const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------------
// Motores (partida e vitrine da tela inicial)
// ---------------------------------------------------------------------------
let replayCountdownTimer: ReturnType<typeof setInterval> | null = null;
const clearReplayCountdown = () => {
  if (replayCountdownTimer) {
    clearInterval(replayCountdownTimer);
    replayCountdownTimer = null;
  }
};

const endGame = (victory: boolean) => {
  const s = engine.state;
  gameMode.value = 'GAMEOVER';
  audio?.stopMusic();
  clearReplayCountdown();
  // vinheta de "acabou": alegre quando o tempo termina, melancólica quando as vidas acabam
  audio?.playSfx(victory ? 'finish' : 'lose');

  endVictory.value = victory;
  finalStats.score = s.score;
  finalStats.distance = Math.floor(s.distance);
  finalStats.mobCount = s.mobCount;
  finalStats.trafCount = s.trafCount;
  finalStats.wrongCount = s.wrongCount;
  copyFeedback.value = '';
  syncHud(true);

  const previousBest = Math.max(personalBest.value, readStoredHighScore());
  if (s.score > previousBest) {
    personalBest.value = s.score;
    isNewPersonalBest.value = true;
    saveStoredHighScore(s.score);
  } else {
    personalBest.value = previousBest;
    isNewPersonalBest.value = false;
  }

  prepareShareImage();

  replayCountdown.value = 5;
  replayCountdownTimer = setInterval(() => {
    replayCountdown.value -= 1;
    if (replayCountdown.value <= 0) {
      replayCountdown.value = 0;
      clearReplayCountdown();
    }
  }, 1000);
};

const engine = createRunEngine({
  profile: selectedProfile.value.id,
  reducedMotion: false,
  hooks: {
    sfx: (name) => audio?.playSfx(name),
    toast: (msg) => showToast(msg),
    gameOver: (victory) => endGame(victory)
  }
});

const demoEngine = createRunEngine({
  profile: 'baixa_visao',
  reducedMotion: true,
  demo: true,
  hooks: { sfx: () => {}, toast: () => {}, gameOver: () => {} }
});

const syncHud = (force = false) => {
  const s = engine.state;
  if (force || hud.lives !== s.lives) hud.lives = s.lives;
  if (force || Math.ceil(hud.timeLeft) !== Math.ceil(s.timeLeft)) hud.timeLeft = s.timeLeft;
  if (force || hud.score !== s.score) hud.score = s.score;
  if (force || hud.mobCount !== s.mobCount) hud.mobCount = s.mobCount;
  if (force || hud.trafCount !== s.trafCount) hud.trafCount = s.trafCount;
  if (currentLane.value !== s.lane) currentLane.value = s.lane;
};

// ---------------------------------------------------------------------------
// Canvas: escala inteira para pixels nítidos
// ---------------------------------------------------------------------------
const contexts = new WeakMap<HTMLCanvasElement, { ctx: CanvasRenderingContext2D; key: string }>();

const prepareCanvas = (canvas: HTMLCanvasElement | null, logicalW: number, logicalH: number) => {
  if (!canvas) return null;
  const cssW = canvas.clientWidth || logicalW;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const k = Math.max(1, Math.ceil((cssW * dpr) / logicalW));
  const key = `${logicalW}x${logicalH}@${k}`;
  const cached = contexts.get(canvas);
  if (cached && cached.key === key) return cached.ctx;
  canvas.width = logicalW * k;
  canvas.height = logicalH * k;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = false;
  contexts.set(canvas, { ctx, key });
  return ctx;
};

const computeSceneW = () => {
  if (typeof window === 'undefined') return SCENE_W_LANDSCAPE;
  const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 760;
  return portrait ? SCENE_W_PORTRAIT : SCENE_W_LANDSCAPE;
};

const handleResize = () => {
  const next = computeSceneW();
  if (next !== sceneW.value) {
    sceneW.value = next;
    engine.setSceneW(next);
    demoEngine.setSceneW(next);
  }
};

// ---------------------------------------------------------------------------
// Laço principal
// ---------------------------------------------------------------------------
let rafId: number | null = null;
let lastTime = 0;
let animClock = 0;

const tick = (now: number) => {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  animClock += dt;

  if (gameMode.value === 'PLAYING') {
    engine.update(dt);
    syncHud();
  }

  if (isGameScreenVisible.value) {
    const ctx = prepareCanvas(gameCanvasRef.value, sceneW.value, SCENE_H);
    if (ctx) renderMulteiRun(ctx, engine.state, look.value);
  } else if (gameMode.value === 'HOME') {
    if (!prefersReducedMotion()) demoEngine.update(dt);
    const ctx = prepareCanvas(heroCanvasRef.value, sceneW.value, SCENE_H);
    if (ctx) renderMulteiRun(ctx, demoEngine.state, HERO_LOOK);
  } else if (gameMode.value === 'SELECT') {
    const ctx = prepareCanvas(previewCanvasRef.value, 96, 104);
    if (ctx) renderCharacterPreview(ctx, 96, 104, look.value, animClock, !prefersReducedMotion());
  }

  rafId = window.requestAnimationFrame(tick);
};

// ---------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------
const handleHomeStart = async () => {
  trackGameEvent('multei_run_iniciar_jogo', { origem: 'tela_inicial' });
  audio?.ensureAudio();
  audio?.playSfx('click');
  audio?.startMusic();
  homeMusicPlaying.value = musicEnabled.value;
  gameMode.value = 'SELECT';
  void loadSprite(look.value.sheetKey);
  await nextTick();
  selectBackBtnRef.value?.focus();
};

const selectGender = (gender: MulteiRunGender) => {
  selectedGender.value = gender;
  audio?.playSfx('click');
};

const selectSkin = (skin: MulteiRunSkin) => {
  selectedSkin.value = skin;
  audio?.playSfx('click');
};

const selectProfile = (profile: MulteiRunProfile) => {
  selectedProfile.value = profile;
  audio?.playSfx('click');
};

watch(
  () => look.value.sheetKey,
  (key) => {
    void loadSprite(key);
  }
);

const renderGuideIcons = () => {
  for (const item of guideItems) renderGuideIcon(guideCanvases.get(item.icon) || null, item.icon);
};

const handleConfirmCharacter = async () => {
  if (isLoadingAssets.value) return;
  audio?.ensureAudio();
  audio?.playSfx('click');
  isLoadingAssets.value = true;
  loadError.value = '';
  try {
    const results = await Promise.all([
      preloadSprites(CORE_SPRITE_KEYS),
      loadSprite(look.value.sheetKey),
      loadSprite(NPC_SHEET_KEY)
    ]);
    const core = results[0];
    if (core.some((img) => !img) || !results[1]) {
      loadError.value = 'Não foi possível carregar a cidade. Verifique sua conexão e tente de novo.';
      return;
    }
    engine.setOptions({ profile: selectedProfile.value.id, reducedMotion: prefersReducedMotion() });
    engine.reset(sceneW.value);
    syncHud(true);
    hasStartedRound.value = false;
    gameMode.value = 'INSTR';
    await nextTick();
    renderGuideIcons();
  } finally {
    isLoadingAssets.value = false;
  }
};

const handlePlayAfterInstructions = () => {
  audio?.ensureAudio();
  audio?.playSfx('click');
  audio?.startMusic();
  hasStartedRound.value = true;
  gameMode.value = 'PLAYING';
  lastTime = performance.now();
};

const handleOpenHelp = async () => {
  if (gameMode.value !== 'PLAYING') return;
  gameMode.value = 'INSTR';
  await nextTick();
  renderGuideIcons();
};

const setLane = (lane: LaneIndex) => {
  if (gameMode.value !== 'PLAYING') return;
  engine.setLane(lane);
  currentLane.value = engine.state.lane;
};

const doReport = () => {
  if (gameMode.value !== 'PLAYING') return;
  audio?.ensureAudio();
  engine.report();
};

const toggleMusic = () => {
  audio?.ensureAudio();
  musicEnabled.value = !musicEnabled.value;
  audio?.setMusicEnabled(musicEnabled.value);
};

/** Na tela inicial a música só toca depois de um gesto: o botão liga/desliga e mostra o estado real */
const homeMusicPlaying = ref(false);
const homeMusicOn = computed(() => musicEnabled.value && homeMusicPlaying.value);
const toggleHomeMusic = () => {
  audio?.ensureAudio();
  if (homeMusicOn.value) {
    musicEnabled.value = false;
    homeMusicPlaying.value = false;
    audio?.setMusicEnabled(false);
  } else {
    musicEnabled.value = true;
    homeMusicPlaying.value = true;
    audio?.setMusicEnabled(true);
    audio?.startMusic();
  }
};

const selectBackBtnRef = ref<HTMLButtonElement | null>(null);
const handleSelectBack = async () => {
  audio?.playSfx('click');
  if (!homeMusicOn.value) audio?.stopMusic();
  gameMode.value = 'HOME';
  await nextTick();
  homeStartBtnRef.value?.focus();
};

const toggleSfx = () => {
  sfxEnabled.value = !sfxEnabled.value;
  audio?.setSfxEnabled(sfxEnabled.value);
  if (sfxEnabled.value) {
    audio?.ensureAudio();
    audio?.playSfx('click');
  }
};

const dismissRotateHint = () => {
  rotateHintDismissed.value = true;
  try {
    window.sessionStorage.setItem(ROTATE_HINT_KEY, '1');
  } catch {
    // ignora
  }
};

const SHARE_IMAGE_URL = '/images/multei/game/compartilhar-multei-run.jpg';

let shareFile: File | null = null;
const prepareShareImage = () => {
  shareFile = null;
  if (typeof document === 'undefined') return;
  buildShareImage()
    .then((f) => {
      shareFile = f;
    })
    .catch(() => {
      shareFile = null;
    });
};

/** Imagem-convite com o selo da pontuação ("Meu novo recorde" quando bate o recorde pessoal) */
const buildShareImage = async (): Promise<File | null> => {
  const img = new Image();
  img.decoding = 'async';
  img.src = SHARE_IMAGE_URL;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 1200;
  canvas.height = img.naturalHeight || 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  try {
    await document.fonts?.load('800 44px Poppins');
  } catch {
    // usa a fonte de reserva
  }
  const label = isNewPersonalBest.value ? 'Meu novo recorde:' : 'Minha pontuação:';
  const score = `${finalStats.score.toLocaleString('pt-BR')} pts`;
  const font = (w: number, size: number) => `${w} ${size}px Poppins, "Helvetica Neue", Arial, sans-serif`;
  ctx.font = font(700, 30);
  const lw = ctx.measureText(label).width;
  ctx.font = font(800, 54);
  const sw = ctx.measureText(score).width;
  const boxW = Math.max(lw, sw) + 64;
  const boxH = 136;
  const x = canvas.width - boxW - 40;
  const y = 40;
  ctx.fillStyle = 'rgba(30, 27, 36, 0.25)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 8, boxW, boxH, 24);
  ctx.fill();
  ctx.fillStyle = '#F4B400';
  ctx.strokeStyle = '#5A0B5C';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4A094B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = font(700, 30);
  ctx.fillText(label, x + boxW / 2, y + 50);
  ctx.font = font(800, 54);
  ctx.fillText(score, x + boxW / 2, y + 108);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  return blob ? new File([blob], 'multei-run-resultado.jpg', { type: 'image/jpeg' }) : null;
};

const handleShareResult = async () => {
  trackGameEvent('multei_run_compartilhar_resultado', {
    pontuacao: finalStats.score,
    novo_recorde: isNewPersonalBest.value
  });
  const text =
    `${isNewPersonalBest.value ? 'Novo recorde pessoal: ' : 'Fiz '}${finalStats.score} pontos no Multei Run! ` +
    `Registrei ${finalStats.mobCount} barreira(s) de mobilidade urbana e ` +
    `${finalStats.trafCount} infração(ões) em vaga PcD.\n\n` +
    `Na vida real, registre no Multei: https://www.valepcd.com.br/multei\n` +
    `Jogue você também: https://www.valepcd.com.br/multei/game`;
  // Web Share com a imagem-convite personalizada (celulares); no desktop, copia o texto
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      // sem o campo url: alguns apps descartam o texto quando há url + arquivo; os links vão no texto
      const shareData: ShareData = { title: 'Multei Run', text };
      try {
        // a imagem já foi preparada ao abrir a tela final: o compartilhamento sai direto do toque
        const file = shareFile ?? (await buildShareImage());
        if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) shareData.files = [file];
      } catch {
        // sem imagem: compartilha só o texto
      }
      await navigator.share(shareData);
      copyFeedback.value = 'Obrigado por compartilhar!';
      return;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
  }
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
  engine.reset(sceneW.value);
  isNewPersonalBest.value = false;
  syncHud(true);
  gameMode.value = 'PLAYING';
  audio?.startMusic();
  lastTime = performance.now();
};

const handleBackHome = async () => {
  clearReplayCountdown();
  audio?.stopMusic();
  homeMusicPlaying.value = false;
  replayCountdown.value = 0;
  gameMode.value = 'HOME';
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
  isTouchDevice.value = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  try {
    rotateHintDismissed.value = window.sessionStorage.getItem(ROTATE_HINT_KEY) === '1';
  } catch {
    rotateHintDismissed.value = false;
  }

  audio = createMulteiRunAudio({ shouldPauseMusic: () => gameMode.value === 'GAMEOVER' });
  audio.setMusicEnabled(musicEnabled.value);
  audio.setSfxEnabled(sfxEnabled.value);

  sceneW.value = computeSceneW();
  engine.reset(sceneW.value);
  demoEngine.reset(sceneW.value);

  // Cenário da tela inicial: carrega só o necessário para a vitrine; o restante vem ao escolher o personagem
  void preloadSprites(['bg_sky', 'bg_far', 'bg_near', 'bg_street', 'ground_sidewalk', 'cars_parked', 'cars_traffic', 'pcd_sign', 'credential', HERO_LOOK.sheetKey]);

  window.addEventListener('resize', handleResize);
  window.addEventListener('keydown', onWindowKeydown);
  lastTime = performance.now();
  rafId = window.requestAnimationFrame(tick);
});

onBeforeUnmount(() => {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  clearReplayCountdown();
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  audio?.dispose();
  audio = null;
  window.removeEventListener('resize', handleResize);
  window.removeEventListener('keydown', onWindowKeydown);
});
</script>

<style scoped>
.multei-run-root {
  --mr-bg: #f6f2f7;
  --mr-purple: #86007d;
  --mr-purple-dark: #5c0056;
  --mr-lilac: #efe0f2;
  --mr-gold: #f4b400;
  --mr-gold-dark: #b98600;
  --mr-text: #1e1b24;
  --mr-muted: #4d4757;
  --mr-white: #ffffff;
  --mr-green: #15803d;
  --mr-red: #b42318;

  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--mr-bg);
  color: var(--mr-text);
  font-family: 'Poppins', 'Poppins Fallback', system-ui, sans-serif;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow-x: hidden;
  -webkit-tap-highlight-color: transparent;
}

.multei-run-root *,
.multei-run-root *::before,
.multei-run-root *::after {
  box-sizing: border-box;
}

.multei-run-root ::selection {
  background: var(--mr-gold);
  color: var(--mr-text);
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
  border: 2px solid var(--mr-purple);
  border-radius: 20px;
  padding: 24px 20px 20px;
  box-shadow: 0 18px 40px -18px rgba(92, 0, 86, 0.35);
  text-align: center;
}

h1,
h2 {
  font-family: inherit;
  margin: 0 0 10px;
  color: var(--mr-purple);
  line-height: 1.15;
  text-wrap: balance;
}

h2 {
  font-size: 1.45rem;
  font-weight: 800;
}

p {
  font-size: 1rem;
  margin: 0 0 12px;
  color: var(--mr-muted);
  line-height: 1.5;
}

.pixel-canvas {
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

/* Botões */
.mr-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 48px;
  padding: 12px 20px;
  border-radius: 14px;
  border: 2px solid var(--mr-purple-dark);
  font-family: inherit;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
  text-decoration: none;
  transition: transform 0.12s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.12s cubic-bezier(0.16, 1, 0.3, 1),
    background-color 0.15s ease;
  box-shadow: 0 4px 0 var(--mr-purple-dark);
  touch-action: manipulation;
}

.mr-btn:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow: 0 1px 0 var(--mr-purple-dark);
}

.mr-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  box-shadow: none;
}

.mr-btn:focus-visible,
.chip:focus-visible,
.skin-swatch:focus-visible,
.hud-btn:focus-visible,
.ctrl-btn:focus-visible,
.home-link:focus-visible,
.rotate-close:focus-visible {
  outline: 3px solid var(--mr-gold);
  outline-offset: 2px;
}

.mr-btn-full {
  width: 100%;
}

.mr-btn-primary {
  background: var(--mr-purple);
  color: var(--mr-white);
}

.mr-btn-primary:hover:not(:disabled) {
  background: #9c1693;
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
  min-height: 44px;
  padding: 10px 14px;
  font-size: 0.92rem;
  border-radius: 12px;
}

/* Tela inicial */
.home-screen {
  justify-content: flex-start;
  padding: 0 0 24px;
}

.home-scene {
  width: min(100%, calc(64dvh * (var(--scene-ratio))));
  aspect-ratio: var(--scene-ratio);
  overflow: hidden;
  background: #efe7ec;
}

@media (min-width: 760px) {
  .home-scene {
    margin-top: 16px;
    border-radius: 18px;
  }
}

.home-scene .scene-canvas {
  width: 100%;
  height: 100%;
}

.home-card {
  margin-top: -18px;
  position: relative;
  z-index: 1;
  width: calc(100% - 32px);
}



.logo-title {
  font-size: clamp(2.2rem, 7vw, 3.2rem);
  font-weight: 800;
  letter-spacing: -0.02em;
  margin-bottom: 2px;
}

.home-byline {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--mr-purple);
  margin-bottom: 14px;
}

.home-lead {
  max-width: 46ch;
  margin-left: auto;
  margin-right: auto;
}

.home-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 18px;
}

.home-link {
  display: inline-block;
  margin-top: 14px;
  color: var(--mr-purple);
  font-weight: 600;
  font-size: 0.92rem;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* Seleção */
.select-card {
  max-width: 720px;
  text-align: left;
}

.select-card h2 {
  text-align: center;
}

.select-head {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.select-head h2 {
  margin: 0;
}

/* espaço à direita do mesmo tamanho do botão, para o título ficar centralizado */
.select-head::after {
  content: '';
  width: 96px;
}

.select-back {
  width: 96px;
}

@media (max-width: 520px) {
  .select-head {
    grid-template-columns: auto 1fr;
  }
  .select-head::after {
    display: none;
  }
}

.home-scene {
  position: relative;
}

.home-music-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 44px;
  height: 44px;
}

.select-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  margin: 8px 0 16px;
}

@media (min-width: 640px) {
  .select-layout {
    grid-template-columns: 220px 1fr;
    align-items: start;
  }
}

.preview-stage {
  background: #e9e1ee;
  border: 2px solid var(--mr-lilac);
  border-radius: 16px;
  overflow: hidden;
  width: 100%;
  max-width: 160px;
  margin: 0 auto;
  aspect-ratio: 96 / 104;
}

@media (min-width: 640px) {
  .preview-stage {
    max-width: 220px;
  }
}

.preview-canvas {
  width: 100%;
  height: 100%;
}

.profile-hint {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--mr-purple-dark);
  margin: 10px 0 0;
  min-height: 4.5em;
}

.option-group {
  margin-bottom: 14px;
}

.option-label {
  display: block;
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--mr-text);
  margin-bottom: 8px;
}

.chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  min-height: 40px;
  padding: 8px 12px;
  border-radius: 12px;
  border: 2px solid #d6c8dc;
  background: var(--mr-white);
  color: var(--mr-text);
  font-family: inherit;
  font-weight: 600;
  font-size: 0.88rem;
  cursor: pointer;
  touch-action: manipulation;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.chip:hover {
  border-color: var(--mr-purple);
}

.chip.active {
  background: var(--mr-purple);
  color: var(--mr-white);
  border-color: var(--mr-purple-dark);
}

.skin-grid {
  display: flex;
  gap: 10px;
}

.skin-swatch {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 3px solid var(--mr-white);
  background: var(--swatch);
  box-shadow: 0 0 0 2px #d6c8dc;
  cursor: pointer;
  transition: box-shadow 0.15s ease, transform 0.15s cubic-bezier(0.16, 1, 0.3, 1);
}

.skin-swatch.active {
  box-shadow: 0 0 0 3px var(--mr-purple);
  transform: scale(1.06);
}

.load-error {
  color: var(--mr-red);
  font-weight: 600;
  font-size: 0.92rem;
}

/* Jogo */
.game-screen {
  justify-content: flex-start;
  padding: 10px;
  gap: 10px;
  max-width: 1100px;
  margin: 0 auto;
}

@media (orientation: portrait) and (max-width: 759px) {
  .game-screen {
    justify-content: center;
    gap: 16px;
  }
}

.canvas-wrap {
  position: relative;
  width: min(100%, calc((100dvh - 170px) * (var(--scene-ratio))));
  aspect-ratio: var(--scene-ratio);
  border-radius: 14px;
  overflow: hidden;
  background: #efe7ec;
  box-shadow: 0 16px 36px -20px rgba(30, 27, 36, 0.55);
}

.canvas-wrap .scene-canvas {
  width: 100%;
  height: 100%;
}

.hud {
  position: absolute;
  inset: 8px 8px auto 8px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 6px;
  pointer-events: none;
}

.hud-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  pointer-events: auto;
}

.hud-group:last-child {
  justify-content: flex-end;
}

.hud-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-height: 30px;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  color: var(--mr-text);
  font-weight: 700;
  font-size: 0.82rem;
  box-shadow: 0 2px 8px -2px rgba(30, 27, 36, 0.35);
}

.hud-pill abbr {
  text-decoration: none;
  color: var(--mr-muted);
  font-weight: 600;
}

.hud-score {
  background: var(--mr-gold);
}

.hud-pill.is-urgent {
  background: var(--mr-red);
  color: var(--mr-white);
}

.heart-on {
  color: #d92d20;
}

.heart-off {
  color: #8b8394;
}

.hud-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.88);
  color: var(--mr-purple);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px -2px rgba(30, 27, 36, 0.35);
  touch-action: manipulation;
}

.hud-btn.muted {
  color: var(--mr-muted);
  background: rgba(255, 255, 255, 0.65);
}

@media (max-width: 520px) {
  .hud-optional {
    display: none;
  }

  .hud-pill {
    font-size: 0.76rem;
    min-height: 28px;
    padding: 3px 8px;
  }

  .hud-btn {
    width: 32px;
    height: 32px;
  }
}

.toast {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%) translateY(6px);
  max-width: calc(100% - 24px);
  padding: 8px 14px;
  border-radius: 12px;
  background: rgba(30, 27, 36, 0.9);
  color: var(--mr-white);
  font-size: 0.86rem;
  font-weight: 600;
  text-align: center;
  line-height: 1.35;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.18s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

.rotate-hint {
  position: absolute;
  left: 8px;
  top: 46px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 4px 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--mr-purple-dark);
  font-size: 0.76rem;
  font-weight: 600;
}

.rotate-close {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--mr-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

/* Controles */
.controls {
  width: min(100%, 720px);
  display: grid;
  grid-template-columns: 1fr 1fr 1.4fr;
  gap: 10px;
}

.ctrl-col {
  display: grid;
  grid-template-rows: auto auto;
  gap: 6px;
}

.ctrl-btn {
  width: 100%;
  min-height: 60px;
  padding: 10px 8px;
  border-radius: 16px;
  border: 2px solid var(--mr-purple-dark);
  background: var(--mr-white);
  color: var(--mr-purple);
  font-family: inherit;
  font-weight: 700;
  font-size: 0.9rem;
  line-height: 1.2;
  box-shadow: 0 4px 0 var(--mr-purple-dark);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  touch-action: manipulation;
  transition: background-color 0.15s ease;
}

.ctrl-btn.is-current {
  background: var(--mr-lilac);
}

.ctrl-btn:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 var(--mr-purple-dark);
}

.ctrl-btn.report {
  background: var(--mr-gold);
  color: var(--mr-text);
  border-color: var(--mr-gold-dark);
  box-shadow: 0 4px 0 var(--mr-gold-dark);
}

.ctrl-btn.report:active {
  box-shadow: 0 1px 0 var(--mr-gold-dark);
}

.ctrl-shortcut {
  display: flex;
  justify-content: center;
}

.ctrl-shortcut-visual {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 0.74rem;
  color: var(--mr-muted);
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
  font-weight: 700;
}

.shortcut-sep {
  font-size: 0.7rem;
}

@media (pointer: coarse) {
  .ctrl-shortcut {
    display: none;
  }
}

/* Modais */
:global(html.multei-modal-scroll-locked),
:global(body.multei-modal-scroll-locked) {
  overflow: hidden;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(30, 27, 36, 0.66);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  z-index: 50;
}

.modal-card {
  width: 100%;
  max-width: 560px;
  max-height: 92vh;
  max-height: 92dvh;
  overflow-y: auto;
  background: var(--mr-white);
  border: 2px solid var(--mr-purple);
  border-radius: 20px;
  padding: 22px 20px;
  box-shadow: 0 24px 60px -24px rgba(30, 27, 36, 0.6);
  text-align: center;
}

.modal-card h2[tabindex='-1']:focus:not(:focus-visible) {
  outline: none;
}

.instr-lead {
  font-size: 0.92rem;
  color: var(--mr-purple-dark);
  background: var(--mr-lilac);
  border-radius: 12px;
  padding: 10px 12px;
  text-align: left;
}

.instr-grid {
  list-style: none;
  margin: 12px 0 16px;
  padding: 0;
  display: grid;
  gap: 8px;
  text-align: left;
}

.instr-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 12px;
  border: 1.5px solid var(--mr-lilac);
  font-size: 0.88rem;
  line-height: 1.4;
  color: var(--mr-text);
}

.instr-icon {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 10px;
  background: #f1ebf3;
  display: flex;
  align-items: center;
  justify-content: center;
}

.instr-icon canvas {
  width: 40px;
  height: 40px;
}

.highscore-banner {
  margin: 12px 0;
  padding: 10px 14px;
  border-radius: 14px;
  border: 1.5px solid var(--mr-lilac);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.highscore-banner.is-new-record {
  background: #fff6d6;
  border-color: var(--mr-gold-dark);
}

.new-record-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--mr-gold);
  color: var(--mr-text);
  font-weight: 800;
  font-size: 0.82rem;
}

.highscore-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.highscore-label {
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--mr-muted);
}

.highscore-score {
  font-size: 1.1rem;
  color: var(--mr-purple);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin: 12px 0;
}

.stat-box {
  background: #f4edf6;
  border-radius: 12px;
  padding: 10px;
  display: flex;
  flex-direction: column-reverse;
  gap: 2px;
}

.stat-box dt {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--mr-muted);
}

.stat-box dd {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--mr-purple);
}

.final-wrong-text {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--mr-red);
}

.final-wrong-text.is-clean {
  color: var(--mr-green);
}

.end-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}

.copy-feedback {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--mr-green);
  min-height: 1.3em;
  margin-top: 8px;
  user-select: text;
}

@media (prefers-reduced-motion: reduce) {
  .mr-btn,
  .toast,
  .skin-swatch,
  .chip {
    transition: none;
  }
}

@media (min-width: 760px) {
  .home-card {
    margin-top: -72px;
    max-width: 620px;
    padding: 20px 28px 16px;
  }

  /* Desktop: cena + cartão cabem na altura da janela, sem rolagem */
  .home-screen {
    height: 100vh;
    height: 100dvh;
    min-height: 0;
    justify-content: center;
    padding: 16px 0;
    overflow: hidden;
  }

  .home-scene {
    width: min(calc(100% - 32px), calc((100dvh - 300px) * (var(--scene-ratio))));
    margin-top: 0;
  }

  .home-byline {
    margin-bottom: 8px;
  }

  .home-lead {
    margin-bottom: 0;
  }

  .home-actions {
    flex-direction: row;
    margin-top: 14px;
  }

  .home-actions .mr-btn {
    flex: 1;
  }

  .home-link {
    margin-top: 10px;
  }
}

/* Fim de jogo: a cena esmaece, o fundo escurece e o cartão sobe com leve elástico; os blocos entram em sequência */
.canvas-wrap {
  transition: filter 0.6s ease;
}

.canvas-wrap.is-ended {
  filter: saturate(0.55) brightness(0.85);
}

.mr-end-enter-active {
  transition: opacity 0.45s ease 0.25s;
}

.mr-end-leave-active {
  transition: opacity 0.2s ease;
}

.mr-end-enter-from,
.mr-end-leave-to {
  opacity: 0;
}

.mr-end-enter-active .end-card {
  animation: mr-end-card 0.6s cubic-bezier(0.22, 1.2, 0.36, 1) 0.35s both;
}

.mr-end-enter-active .end-card > * {
  animation: mr-end-item 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.mr-end-enter-active .end-card > :nth-child(1) { animation-delay: 0.5s; }
.mr-end-enter-active .end-card > :nth-child(2) { animation-delay: 0.58s; }
.mr-end-enter-active .end-card > :nth-child(3) { animation-delay: 0.66s; }
.mr-end-enter-active .end-card > :nth-child(4) { animation-delay: 0.74s; }
.mr-end-enter-active .end-card > :nth-child(5) { animation-delay: 0.82s; }
.mr-end-enter-active .end-card > :nth-child(n + 6) { animation-delay: 0.9s; }

@keyframes mr-end-card {
  from {
    opacity: 0;
    transform: translateY(28px) scale(0.94);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes mr-end-item {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .canvas-wrap,
  .mr-end-enter-active,
  .mr-end-leave-active {
    transition: none;
  }
  .mr-end-enter-active .end-card,
  .mr-end-enter-active .end-card > * {
    animation: none;
  }
}
</style>
