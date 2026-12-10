<template>
  <component
    :is="linked ? NuxtLinkComp : 'div'"
    v-bind="linked ? { to: mapTarget, 'aria-label': 'Multei: ir para o mapa' } : {}"
    class="multei-brand-logo"
    :class="{
      'is-left': align === 'left',
      'is-compact': compact
    }"
  >
    <!-- Versão positiva roxa no tema claro; versão negativa branca no tema escuro (Manual da Marca, p. 10–11) -->
    <img
      class="logo-img multei-logo-light"
      src="/images/multei/logo-multei.webp"
      alt=""
      width="704"
      height="266"
      decoding="async"
    />
    <img
      class="logo-img multei-logo-dark"
      src="/images/multei/logo-multei-dark.webp"
      alt=""
      width="704"
      height="266"
      decoding="async"
    />
  </component>
</template>

<script setup lang="ts">
import { computed, resolveComponent } from 'vue';
import { resolveMulteiRoutePath } from '~/utils/multeiStandalone';

withDefaults(
  defineProps<{
    /** Quando `false`, a logo é só decorativa (sem link), ex.: dentro de um card que já tem botão. */
    linked?: boolean;
    /** Alinhamento da marca: `left` para páginas editoriais (Read mode), `center` como padrão. */
    align?: 'center' | 'left';
    /** Versão mais compacta para uso dentro do cabeçalho compartilhado. */
    compact?: boolean;
  }>(),
  {
    linked: true,
    align: 'center',
    compact: false
  }
);

const route = useRoute();
const NuxtLinkComp = resolveComponent('NuxtLink');

const mapTarget = computed(() => resolveMulteiRoutePath('/multei', route.path));
</script>

<style scoped>
.multei-brand-logo {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  margin: 0 auto 1.5rem;
  border-radius: 12px;
  line-height: 0;
}

.multei-brand-logo.is-left {
  margin: 0 0 1.25rem;
}

.multei-brand-logo.is-compact {
  margin: 0;
}

a.multei-brand-logo:focus-visible {
  outline: 3px solid var(--focus-ring, #86007D);
  outline-offset: 4px;
}

.logo-img {
  display: block;
  width: clamp(160px, 38vw, 220px);
  height: auto;
  border-radius: 12px;
}

.multei-brand-logo.is-compact .logo-img {
  width: clamp(120px, 28vw, 152px);
}

.multei-logo-dark {
  display: none;
}

/* Vite 8 / LightningCSS: seletor completo dentro de :global(...) para evitar truncamento */
:global([data-theme="dark"] .multei-logo-light),
:global(.theme-dark .multei-logo-light) {
  display: none;
}

:global([data-theme="dark"] .multei-logo-dark),
:global(.theme-dark .multei-logo-dark) {
  display: block;
}
</style>
