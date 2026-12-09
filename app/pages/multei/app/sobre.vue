<script setup lang="ts">
import MulteiSobrePage from '~/pages/multei/sobre.vue';

useHead({
  meta: [{ key: 'robots', name: 'robots', content: 'noindex, nofollow' }],
  link: [{ key: 'canonical', rel: 'canonical', href: 'https://www.valepcd.com.br/multei/sobre' }]
});
</script>

<template>
  <MulteiSobrePage />
</template>
