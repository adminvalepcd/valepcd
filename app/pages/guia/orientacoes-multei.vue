<script setup lang="ts">
import MulteiOrientacoesPage from '~/pages/multei/orientacoes.vue';

// Rota espelho fora do escopo `/multei` do PWA para abrir no navegador sem substituir o mapa instalado.
useHead({
  meta: [{ key: 'robots', name: 'robots', content: 'noindex, follow' }],
  link: [{ key: 'canonical', rel: 'canonical', href: 'https://www.valepcd.com.br/multei/orientacoes' }]
});
</script>

<template>
  <MulteiOrientacoesPage />
</template>
