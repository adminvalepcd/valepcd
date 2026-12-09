<template>
  <Transition name="install-banner-slide">
    <aside
      v-if="shouldShow"
      class="multei-install-banner"
      aria-label="Instalar aplicativo Multei"
    >
      <img
        src="/icons/multei-icon-192.png?v=2"
        alt=""
        width="36"
        height="36"
        class="install-banner-icon"
        aria-hidden="true"
        decoding="async"
      />

      <div class="install-banner-copy">
        <p class="install-banner-title">
          {{ bannerMode === 'ios' ? 'Adicione o Multei à tela inicial' : 'Instalar o app Multei' }}
        </p>
        <p v-if="bannerMode === 'prompt'" class="install-banner-desc">
          Acesso rápido direto pelo ícone na tela inicial.
        </p>
        <p v-else class="install-banner-desc">
          Toque em
          <span class="ios-share-inline">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="ios-share-icon"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M12 3v12" />
              <polyline points="8 7 12 3 16 7" />
              <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
            </svg>
            <strong class="ios-share-label">Compartilhar</strong>
          </span>
          e em <strong>Adicionar à Tela de Início</strong>.
        </p>
      </div>

      <button
        v-if="bannerMode === 'prompt'"
        type="button"
        class="install-banner-cta"
        :disabled="isPrompting"
        @click="handleInstallClick"
      >
        {{ isPrompting ? 'Abrindo...' : 'Instalar' }}
      </button>

      <button
        type="button"
        class="install-banner-close"
        aria-label="Fechar aviso de instalação do aplicativo"
        @click="dismiss"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="install-close-icon"
          aria-hidden="true"
          focusable="false"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { recordMulteiPwaInstallOnce } from '~/utils/multeiPwaInstallMetrics';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'multei_install_dismissed_at';
const VISIT_COUNT_STORAGE_KEY = 'multei_visit_count';
const DISMISS_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias

const props = withDefaults(
  defineProps<{
    suppressed?: boolean;
    hasCreatedIncident?: boolean;
  }>(),
  {
    suppressed: false,
    hasCreatedIncident: false
  }
);

const emit = defineEmits<{
  'standalone-change': [isStandalone: boolean];
}>();

const route = useRoute();
const bannerMode = ref<'hidden' | 'prompt' | 'ios'>('hidden');
const isStandalone = ref(false);
const isDismissed = ref(false);
const isPrompting = ref(false);
const visitCount = ref(0);
const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null);

let standaloneMediaQuery: MediaQueryList | null = null;
let fullscreenMediaQuery: MediaQueryList | null = null;

const isDefaultMulteiScope = computed(
  () => route.path === '/multei' || route.path.startsWith('/multei/')
);

const hasEarnedInstallPrompt = computed(() => visitCount.value >= 2 || props.hasCreatedIncident);

const shouldShow = computed(
  () =>
    !props.suppressed &&
    hasEarnedInstallPrompt.value &&
    isDefaultMulteiScope.value &&
    !isStandalone.value &&
    !isDismissed.value &&
    bannerMode.value !== 'hidden'
);

function recordAndReadVisitCount(): number {
  try {
    const raw = window.localStorage.getItem(VISIT_COUNT_STORAGE_KEY);
    const prev = raw ? Number.parseInt(raw, 10) : 0;
    const next = Number.isFinite(prev) && prev > 0 ? prev + 1 : 1;
    window.localStorage.setItem(VISIT_COUNT_STORAGE_KEY, String(next));
    return next;
  } catch {
    return 1;
  }
}

function readDismissedState(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const dismissedAt = Number.parseInt(raw, 10);
    if (!Number.isFinite(dismissedAt)) return false;
    if (Date.now() - dismissedAt < DISMISS_TTL_MS) {
      return true;
    }
    window.localStorage.removeItem(DISMISS_STORAGE_KEY);
  } catch {
    // localStorage indisponível (ex.: navegação privada restrita)
  }
  return false;
}

function persistDismissedState() {
  try {
    window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
  } catch {
    // Segue sem persistir caso o armazenamento esteja bloqueado
  }
}

function detectStandalone(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: minimal-ui)').matches) ||
    nav.standalone === true
  );
}

function detectIosSafari(): boolean {
  const ua = window.navigator.userAgent || '';
  const isIosDevice =
    /iphone|ipod|ipad/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  if (!isIosDevice) return false;

  const isInAppBrowser =
    /fban|fbav|instagram|whatsapp|linkedinapp|bytedancewebview|musical_ly|line\/|twitter|snapchat/i.test(ua);
  const isOtherIosBrowser = /crios|fxios|edgios|opios|duckduckgo/i.test(ua);
  return /safari/i.test(ua) && !isInAppBrowser && !isOtherIosBrowser;
}

function syncStandaloneState() {
  const next = detectStandalone();
  isStandalone.value = next;
  emit('standalone-change', next);
  if (next) {
    bannerMode.value = 'hidden';
    deferredPrompt.value = null;
    void recordMulteiPwaInstallOnce('standalone_open');
  }
}

function handleBeforeInstallPrompt(event: Event) {
  const promptEvent = event as BeforeInstallPromptEvent;
  if (typeof promptEvent.prompt !== 'function') return;
  promptEvent.preventDefault();
  if (isStandalone.value || isDismissed.value || !isDefaultMulteiScope.value) return;
  deferredPrompt.value = promptEvent;
  bannerMode.value = 'prompt';
}

function handleAppInstalled() {
  deferredPrompt.value = null;
  bannerMode.value = 'hidden';
  isDismissed.value = true;
  void recordMulteiPwaInstallOnce('appinstalled');
}

async function handleInstallClick() {
  const promptEvent = deferredPrompt.value;
  if (!promptEvent || isPrompting.value) return;

  isPrompting.value = true;
  deferredPrompt.value = null;
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    bannerMode.value = 'hidden';
    if (choice.outcome === 'dismissed') {
      isDismissed.value = true;
      persistDismissedState();
    }
  } catch {
    bannerMode.value = 'hidden';
  } finally {
    isPrompting.value = false;
  }
}

function dismiss() {
  isDismissed.value = true;
  bannerMode.value = 'hidden';
  deferredPrompt.value = null;
  persistDismissedState();
}

function registerServiceWorker() {
  if (!('serviceWorker' in window.navigator)) return;
  window.navigator.serviceWorker.register('/sw-image-cache.js').catch(() => {});
}

onMounted(() => {
  syncStandaloneState();
  isDismissed.value = readDismissedState();
  visitCount.value = recordAndReadVisitCount();

  // Garante o registro do Service Worker mesmo quando `load` já disparou ou em modo mock local.
  if (document.readyState === 'complete') {
    registerServiceWorker();
  } else {
    window.addEventListener('load', registerServiceWorker, { once: true });
  }

  standaloneMediaQuery = window.matchMedia?.('(display-mode: standalone)') ?? null;
  fullscreenMediaQuery = window.matchMedia?.('(display-mode: fullscreen)') ?? null;
  standaloneMediaQuery?.addEventListener?.('change', syncStandaloneState);
  fullscreenMediaQuery?.addEventListener?.('change', syncStandaloneState);

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);

  if (!isStandalone.value && !isDismissed.value && isDefaultMulteiScope.value && detectIosSafari()) {
    bannerMode.value = 'ios';
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('load', registerServiceWorker);
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.removeEventListener('appinstalled', handleAppInstalled);
  standaloneMediaQuery?.removeEventListener?.('change', syncStandaloneState);
  fullscreenMediaQuery?.removeEventListener?.('change', syncStandaloneState);
});
</script>

<style scoped>
.multei-install-banner {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  max-width: 440px;
  margin: 0 auto 0.65rem;
  padding: 0.55rem 0.6rem 0.55rem 0.7rem;
  box-sizing: border-box;
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.96));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--mp-border, rgba(134, 0, 125, 0.18));
  border-radius: 14px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.18);
  color: var(--mp-text, #0f172a);
  font-family: 'Poppins', sans-serif;
}

.install-banner-icon {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  flex-shrink: 0;
  display: block;
  background: #ffffff;
  border: 1px solid rgba(134, 0, 125, 0.14);
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.1);
}

.install-banner-copy {
  flex: 1 1 auto;
  min-width: 0;
}

.install-banner-title {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 700;
  line-height: 1.25;
  color: var(--mp-text, #0f172a);
}

.install-banner-desc {
  margin: 0.12rem 0 0;
  font-size: 0.78rem;
  line-height: 1.35;
  color: var(--mp-text-muted, #475569);
}

.ios-share-inline {
  display: inline-flex;
  align-items: center;
  gap: 0.18rem;
  vertical-align: -2px;
  color: var(--mp-primary-ink, #6b0064);
}

.ios-share-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.ios-share-label {
  font-weight: 600;
}

.install-banner-cta {
  flex-shrink: 0;
  min-height: 44px;
  padding: 0.45rem 1rem;
  border: none;
  border-radius: 9999px;
  background: var(--mp-primary, #86007d);
  color: #ffffff;
  font-family: 'Poppins', sans-serif;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.install-banner-cta:hover:not(:disabled) {
  background: var(--mp-primary-hover, #6a0063);
  transform: translateY(-1px);
}

.install-banner-cta:disabled {
  opacity: 0.7;
  cursor: wait;
}

.install-banner-close {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 9999px;
  background: transparent;
  color: var(--mp-text-muted, #334155);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.install-banner-close:hover {
  background: var(--mp-surface-subtle, rgba(15, 23, 42, 0.08));
  color: var(--mp-text, #0f172a);
}

.install-close-icon {
  width: 16px;
  height: 16px;
}

.install-banner-cta:focus-visible,
.install-banner-close:focus-visible {
  outline: 2px solid #86007d;
  outline-offset: 2px;
}

.install-banner-slide-enter-active,
.install-banner-slide-leave-active {
  transition: opacity 0.22s ease, transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.install-banner-slide-enter-from,
.install-banner-slide-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@media (max-width: 640px) {
  .multei-install-banner {
    gap: 0.5rem;
    padding: 0.45rem 0.4rem 0.45rem 0.6rem;
    margin-bottom: 0.55rem;
  }

  .install-banner-cta {
    min-height: 44px;
    padding: 0.42rem 0.85rem;
  }

  .install-banner-close {
    width: 44px;
    height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .install-banner-slide-enter-active,
  .install-banner-slide-leave-active,
  .install-banner-cta,
  .install-banner-close {
    transition: none;
  }
}
</style>
