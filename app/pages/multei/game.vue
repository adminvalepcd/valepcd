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
const GAME_OG_IMAGE = 'https://www.valepcd.com.br/images/multei/og-multei-run.webp';
const GAME_OG_IMAGE_ALT =
  'Multei Run - O jogo: ilustração em pixel art de pessoas com deficiência percorrendo uma rua acessível com piso tátil, faixa de pedestres com rampa e vaga PcD';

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
  shareImageType: 'image/webp',
  shareImageAlt: GAME_OG_IMAGE_ALT
});
</script>
