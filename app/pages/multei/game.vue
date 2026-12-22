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
const GAME_OG_IMAGE = 'https://www.valepcd.com.br/images/multei/og-multei-run-hd.jpg';
const GAME_OG_IMAGE_ALT =
  'Multei Run - Jogue você também: cena em pixel art de uma calçada com piso tátil, onde uma pessoa em cadeira de rodas, uma pessoa com baixa visão e bengala e uma pessoa de muleta registram barreiras no celular, com vagas PcD sinalizadas e um buraco coberto por tábua';

useHead({
  title: GAME_TITLE,
  meta: [
    {
      name: 'description',
      content: GAME_DESCRIPTION
    }
  ],
  link: [
    { rel: 'canonical', href: 'https://www.valepcd.com.br/multei/game' },
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' }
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
  shareImageType: 'image/jpeg',
  shareImageAlt: GAME_OG_IMAGE_ALT
});
</script>
