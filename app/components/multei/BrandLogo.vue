<template>
  <component
    :is="linked ? NuxtLinkComp : 'div'"
    v-bind="linked ? { to: '/multei', 'aria-label': 'Multei: ir para o mapa' } : {}"
    class="multei-brand-logo"
  >
    <!-- Fundo transparente (usa a cor da seção): logo roxa no tema claro, logo branca no tema escuro -->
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

<script setup>
import { resolveComponent } from 'vue';

defineProps({
  /** Quando `false`, a logo é só decorativa (sem link), ex.: dentro de um card que já tem botão. */
  linked: { type: Boolean, default: true }
});

const NuxtLinkComp = resolveComponent('NuxtLink');
</script>

<style scoped>
.multei-brand-logo {
  display: block;
  width: fit-content;
  margin: 0 auto 1.5rem;
  border-radius: 16px;
  line-height: 0;
}

a.multei-brand-logo:focus-visible {
  outline: 3px solid var(--primary, #86007D);
  outline-offset: 4px;
}

.logo-img {
  display: block;
  width: clamp(170px, 40vw, 230px);
  height: auto;
  border-radius: 16px;
}

.multei-logo-dark {
  display: none;
}

:global([data-theme="dark"]) .multei-logo-light,
:global(.theme-dark) .multei-logo-light {
  display: none;
}

:global([data-theme="dark"]) .multei-logo-dark,
:global(.theme-dark) .multei-logo-dark {
  display: block;
}
</style>
