<script setup lang="ts">
import MulteiSobrePage from '~/pages/multei/sobre.vue';

// Rota espelho fora do escopo `/multei` do PWA para abrir no navegador sem substituir o mapa instalado.
useHead({
  meta: [{ key: 'robots', name: 'robots', content: 'noindex, follow' }],
  link: [{ key: 'canonical', rel: 'canonical', href: 'https://www.valepcd.com.br/multei/sobre' }]
});
</script>

<template>
  <MulteiSobrePage />
</template>
