<template>
  <MulteiRunGame />
</template>

<script setup lang="ts">
import MulteiRunGame from '~/components/multei/game/MulteiRunGame.vue';
import { useMulteiSeo } from '~/composables/useMulteiSeo';

definePageMeta({
  layout: false
});

const GAME_TITLE = 'Multei Run - O jogo';
const GAME_DESCRIPTION =
  'Jogo educativo que mostra como funciona o aplicativo Multei do Vale PcD para denunciar problemas de acessibilidade pela cidade, como carros parados irregularmente, buracos nas ruas, falta de rampas e pisos táteis quebrados.';
const GAME_OG_IMAGE = 'https://www.valepcd.com.br/images/multei/og-multei-run-hd.webp';
const GAME_OG_IMAGE_ALT =
  'Multei Run - Jogue você também: cena em pixel art de uma calçada com piso tátil, onde uma pessoa em cadeira de rodas, uma pessoa com baixa visão e bengala e uma pessoa de muleta registram barreiras no celular, com vagas PcD sinalizadas e um buraco coberto por tábua';

useHead({
  title: GAME_TITLE,
  meta: [
    {
      name: 'description',
      content: GAME_DESCRIPTION
    },
    { key: 'multei-theme-color', name: 'theme-color', content: '#6B0F6C' },
    { key: 'multei-mobile-web-app-capable', name: 'mobile-web-app-capable', content: 'yes' },
    { key: 'multei-apple-mobile-web-app-capable', name: 'apple-mobile-web-app-capable', content: 'yes' },
    { key: 'multei-apple-mobile-web-app-status-bar-style', name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
    { key: 'multei-apple-mobile-web-app-title', name: 'apple-mobile-web-app-title', content: 'Multei Run' }
  ],
  link: [
    { rel: 'canonical', href: 'https://www.valepcd.com.br/multei/game' },
    { key: 'multei-manifest', rel: 'manifest', href: '/manifest-multei-game.webmanifest' },
    { key: 'multei-apple-touch-icon', rel: 'apple-touch-icon', sizes: '180x180', href: '/icons/multei-run-icon-180.png?v=1' },
    { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/icons/multei-run-icon-192.png?v=1' },
    { rel: 'shortcut icon', href: '/icons/multei-run-icon-192.png?v=1' }
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'VideoGame',
        name: GAME_TITLE,
        url: 'https://www.valepcd.com.br/multei/game',
        image: GAME_OG_IMAGE,
        description: GAME_DESCRIPTION,
        genre: ['Educational', 'Arcade'],
        playMode: 'SinglePlayer',
        applicationCategory: 'Game',
        operatingSystem: 'Web',
        inLanguage: 'pt-BR',
        isAccessibleForFree: true,
        publisher: {
          '@type': 'NGO',
          name: 'Vale PcD',
          url: 'https://www.valepcd.com.br',
          logo: 'https://www.valepcd.com.br/images/multei/logo-multei-512.webp'
        }
      })
    }
  ]
});

useMulteiSeo({
  shareTitle: GAME_TITLE,
  shareDescription: GAME_DESCRIPTION,
  shareImage: GAME_OG_IMAGE,
  shareImageType: 'image/webp',
  shareImageAlt: GAME_OG_IMAGE_ALT,
  disableDefaultPwa: true
});
</script>
