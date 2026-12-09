<script setup lang="ts">
import MulteiCredencialPage from '~/pages/multei/credencial.vue';

// Rota espelho fora do escopo `/multei` do PWA para abrir no navegador sem substituir o mapa instalado.
useHead({
  meta: [{ key: 'robots', name: 'robots', content: 'noindex, follow' }],
  link: [{ key: 'canonical', rel: 'canonical', href: 'https://www.valepcd.com.br/multei/credencial' }]
});
</script>

<template>
  <MulteiCredencialPage />
</template>
