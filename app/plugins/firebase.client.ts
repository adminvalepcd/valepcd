import { defineNuxtPlugin, useRuntimeConfig } from '#app'
import { setFirebasePublicConfig } from '~/utils/firebaseRuntimeConfig'

/**
 * Plugin leve sem imports do SDK do Firebase:
 * apenas expõe a configuração pública para inicialização sob demanda em `firebaseService.ts`
 * e agenda o registro do Service Worker de cache de imagens após o carregamento inicial,
 * evitando incluir ~600 KB de Firebase no bundle global de todas as páginas.
 */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()

  setFirebasePublicConfig({
    apiKey: String(config.public.firebaseApiKey || ''),
    authDomain: String(config.public.firebaseAuthDomain || ''),
    projectId: String(config.public.firebaseProjectId || ''),
    storageBucket: String(config.public.firebaseStorageBucket || ''),
    messagingSenderId: String(config.public.firebaseMessagingSenderId || ''),
    appId: String(config.public.firebaseAppId || ''),
    useFirebaseMock: String(config.public.useFirebaseMock || '')
  })

  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    const registerSw = () => {
      navigator.serviceWorker.register('/sw-image-cache.js').catch(() => {})
    }
    const scheduleSw = () => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(registerSw, { timeout: 4000 })
      } else {
        setTimeout(registerSw, 2000)
      }
    }
    if (document.readyState === 'complete') {
      scheduleSw()
    } else {
      window.addEventListener('load', scheduleSw, { once: true })
    }
  }
})
