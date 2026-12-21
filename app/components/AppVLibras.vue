<template>
  <div vw class="enabled">
    <div vw-access-button class="active"></div>
    <div vw-plugin-wrapper>
      <div class="vw-plugin-top-wrapper"></div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount } from 'vue'

let idleId = null
let fallbackTimer = null
let cleanupListeners = null

const loadVLibras = () => {
  if (typeof document === 'undefined') return
  if (cleanupListeners) {
    cleanupListeners()
    cleanupListeners = null
  }
  if (document.querySelector('script[src*="vlibras-plugin.js"]')) {
    return
  }
  const script = document.createElement('script')
  script.src = 'https://vlibras.gov.br/app/vlibras-plugin.js'
  script.async = true
  script.defer = true
  script.onload = () => {
    try {
      if (window.VLibras) {
        new window.VLibras.Widget('https://vlibras.gov.br/app')
      }
    } catch (err) {
      console.warn('VLibras initialization failed:', err)
    }
  }
  document.body.appendChild(script)
}

onMounted(() => {
  // Adia o download do VLibras para depois do window.load + tempo ocioso (ou 1ª interação),
  // evitando disputa de CPU e rede com o LCP no celular sem perder a acessibilidade em Libras.
  if (document.querySelector('script[src*="vlibras-plugin.js"]')) {
    return
  }

  const onFirstInteraction = () => loadVLibras()
  const scheduleIdleLoad = () => {
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(() => loadVLibras(), { timeout: 3500 })
    } else {
      fallbackTimer = setTimeout(() => loadVLibras(), 2500)
    }
  }

  window.addEventListener('pointerdown', onFirstInteraction, { once: true, passive: true })
  window.addEventListener('keydown', onFirstInteraction, { once: true, passive: true })

  if (document.readyState === 'complete') {
    scheduleIdleLoad()
  } else {
    window.addEventListener('load', scheduleIdleLoad, { once: true })
  }

  cleanupListeners = () => {
    window.removeEventListener('pointerdown', onFirstInteraction)
    window.removeEventListener('keydown', onFirstInteraction)
    window.removeEventListener('load', scheduleIdleLoad)
    if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(idleId)
      idleId = null
    }
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer)
      fallbackTimer = null
    }
  }
})

onBeforeUnmount(() => {
  if (cleanupListeners) {
    cleanupListeners()
    cleanupListeners = null
  }
})
</script>

<style>
/* VLibras widget styling override container to ensure it stays accessible and doesn't overlap essential elements */
.enabled__vlibras {
  z-index: 99999 !important;
}

/* Mobile: desloca o gatilho para a faixa inferior direita evitando cobrir títulos e selects no centro da tela */
@media (max-width: 768px) {
  html body div[vw].enabled {
    top: auto !important;
    bottom: 84px !important;
    transform: none !important;
  }
}
</style>
