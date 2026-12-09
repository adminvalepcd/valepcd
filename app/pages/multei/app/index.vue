<script setup lang="ts">
import MulteiMapPage from '~/pages/multei/index.vue';

definePageMeta({
  layout: false
});

useHead({
  meta: [{ key: 'robots', name: 'robots', content: 'noindex, nofollow' }]
});
</script>

<template>
  <MulteiMapPage />
</template>
