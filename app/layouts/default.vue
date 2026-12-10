<template>
  <div
    class="app-layout"
    :class="{ 'is-standalone': isStandaloneApp, 'is-multei-route': isMulteiScope }"
  >
    <!-- Atalho de teclado invisível para pular para o conteúdo direto (Acessibilidade) -->
    <a href="#main-content" class="skip-to-content btn btn-secondary">{{ $t('nav.skipToContent') }}</a>

    <!-- Header Acessível (removido no PWA instalado / standalone para manter o foco no Multei) -->
    <AppHeader v-if="!isStandaloneApp" />

    <!-- Conteúdo Principal da Página -->
    <main id="main-content" class="main-content" role="main" tabindex="-1">
      <slot />
    </main>

    <!-- Rodapé (removido no PWA instalado / standalone para evitar navegação para o site do Vale PcD) -->
    <AppFooter v-if="!isStandaloneApp" />

    <!-- VLibras Widget de Acessibilidade -->
    <AppVLibras />

    <!-- Aviso de Consentimento de Cookies -->
    <div class="cookie-consent-host">
      <CookieConsent />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useSitePreferences } from '~/composables/useSitePreferences';
import { isMulteiAppRoute, isMulteiRoute, isMulteiStandaloneMode } from '~/utils/multeiStandalone';
import { recordMulteiPwaInstallOnce } from '~/utils/multeiPwaInstallMetrics';

// Garante sincronização de tema (claro/escuro) e tamanho de fonte mesmo quando o AppHeader não é montado no standalone.
useSitePreferences();

const route = useRoute();
const isStandaloneDisplay = ref(false);
const isMulteiScope = computed(() => isMulteiRoute(route.path));
const isStandaloneApp = computed(
  () => isMulteiAppRoute(route.path) || (isMulteiScope.value && isStandaloneDisplay.value)
);
let mediaQueries: MediaQueryList[] = [];

const syncStandaloneMode = () => {
  const next = isMulteiStandaloneMode();
  isStandaloneDisplay.value = next;
  if (next && isMulteiScope.value) {
    void recordMulteiPwaInstallOnce('standalone_open');
  }
};

onMounted(() => {
  syncStandaloneMode();
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mediaQueries = [
      window.matchMedia('(display-mode: standalone)'),
      window.matchMedia('(display-mode: minimal-ui)'),
      window.matchMedia('(display-mode: window-controls-overlay)')
    ];
    for (const mq of mediaQueries) {
      mq.addEventListener?.('change', syncStandaloneMode);
    }
  }
});

onBeforeUnmount(() => {
  for (const mq of mediaQueries) {
    mq.removeEventListener?.('change', syncStandaloneMode);
  }
  mediaQueries = [];
});
</script>

<style>
.app-layout {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  max-width: 100%;
  overflow-x: clip;
}

.main-content {
  flex: 1 0 auto;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  padding-top: 80px; /* Altura de respiro para compensar o Header fixed */
  padding-bottom: 4rem;
}

/* PWA instalado do Multei (standalone / minimal-ui): remove navbar e rodapé do site Vale PcD */
.app-layout.is-standalone .app-header,
.app-layout.is-standalone .app-footer {
  display: none !important;
}

.app-layout.is-standalone .main-content {
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: calc(2.5rem + env(safe-area-inset-bottom, 0px));
}

@media (display-mode: standalone), (display-mode: minimal-ui) {
  .app-layout.is-multei-route .app-header,
  .app-layout.is-multei-route .app-footer {
    display: none !important;
  }

  .app-layout.is-multei-route .main-content {
    padding-top: env(safe-area-inset-top, 0px);
    padding-bottom: calc(2.5rem + env(safe-area-inset-bottom, 0px));
  }
}

/* Skip Link - Acessibilidade por teclado */
.skip-to-content {
  position: absolute;
  left: -9999px;
  top: auto;
  width: 1px;
  height: 1px;
  overflow: hidden;
  z-index: -1;
}

.skip-to-content:focus {
  position: fixed;
  top: 16px;
  left: 20px;
  width: auto;
  height: auto;
  z-index: 999999;
  background-color: var(--surface); /* Fundo opaco para não sobrepor com o texto do header */
  box-shadow: var(--shadow-md);
}
@media (max-width: 960px) {
  .main-content {
    padding-top: 64px; /* Header mais baixo no mobile */
  }

  .app-layout.is-standalone .main-content {
    padding-top: env(safe-area-inset-top, 0px);
  }
}

@media (max-width: 960px) and (display-mode: standalone),
  (max-width: 960px) and (display-mode: minimal-ui) {
  .app-layout.is-multei-route .main-content {
    padding-top: env(safe-area-inset-top, 0px);
  }
}
</style>
