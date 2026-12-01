<template>
  <Transition name="fade-slide">
    <div
      v-if="isVisible"
      id="cookie-consent-banner"
      class="cookie-consent-banner"
      role="region"
      :aria-label="$t('cookieConsent.regionLabel')"
    >
      <div class="cookie-content">
        <p class="cookie-text">
          <span v-if="currentChoice" class="cookie-current">
            {{ $t('cookieConsent.currentChoice') }}
            <strong>{{ currentChoice === 'all' ? $t('cookieConsent.acceptAll') : $t('cookieConsent.essentialsOnly') }}</strong>.
          </span>
          {{ $t('cookieConsent.message') }}
          <NuxtLink :to="localePath('/privacidade')" class="cookie-link">
            {{ $t('cookieConsent.linkText') }}
          </NuxtLink>.
        </p>
        <div class="cookie-actions">
          <button
            ref="firstButtonRef"
            type="button"
            class="btn btn-secondary btn-cookie"
            :aria-pressed="currentChoice ? String(currentChoice === 'essentials') : undefined"
            @click="choose('essentials')"
          >
            {{ $t('cookieConsent.essentialsOnly') }}
          </button>
          <button
            id="btn-accept-cookies"
            type="button"
            class="btn btn-primary btn-cookie"
            :aria-pressed="currentChoice ? String(currentChoice === 'all') : undefined"
            @click="choose('all')"
          >
            {{ $t('cookieConsent.acceptAll') }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { getMulteiConsent, setMulteiConsent } from '~/plugins/analytics.client'

/*
 * Consentimento de cookies do site inteiro (LGPD).
 * - Nada opcional (medição e publicidade) é liberado antes da escolha: o padrão é "negado"
 *   (ver script de Consent Mode em nuxt.config.ts).
 * - Sem consentimento implícito (rolar/navegar não conta como aceite).
 * - "Apenas essenciais" e "Aceitar todos" com o mesmo destaque.
 * - A mesma escolha vale no mapa do Multei (cookie `multei_consent`, validade de 30 dias).
 * - Revogação tão fácil quanto o aceite: "Preferências de cookies" no rodapé dispara o evento abaixo.
 */
const OPEN_COOKIE_PREFERENCES_EVENT = 'vale:open-cookie-preferences'
const LEGACY_COOKIE = 'cookie-consent-granted=true'

const localePath = useLocalePath()
const isVisible = ref(false)
const currentChoice = ref(null)
const firstButtonRef = ref(null)
let returnFocusEl = null

const updateGoogleConsent = (granted) => {
  const value = granted ? 'granted' : 'denied'
  if (window.gtag) {
    window.gtag('consent', 'update', {
      ad_storage: value,
      ad_user_data: value,
      ad_personalization: value,
      analytics_storage: value
    })
  }
}

const choose = (choice) => {
  setMulteiConsent(choice)
  currentChoice.value = choice
  updateGoogleConsent(choice === 'all')

  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({
    event: choice === 'all' ? 'cookie_consent_granted' : 'cookie_consent_essentials',
    consent_granted: choice === 'all',
    consent_type: 'explicit',
    timestamp: new Date().toISOString()
  })

  isVisible.value = false
  const el = returnFocusEl
  returnFocusEl = null
  if (el && el.isConnected) void nextTick(() => el.focus())
}

const openPreferences = async () => {
  returnFocusEl = document.activeElement
  currentChoice.value = getMulteiConsent()
  isVisible.value = true
  await nextTick()
  firstButtonRef.value?.focus()
}

onMounted(() => {
  window.addEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openPreferences)

  setTimeout(() => {
    const choice = getMulteiConsent()
    // O aceite antigo ("Aceitar e fechar", que também contava rolar a página) não vale como
    // consentimento pela LGPD: o cookie é apagado e a pessoa escolhe de novo.
    if (document.cookie.split(';').some((c) => c.trim() === LEGACY_COOKIE)) {
      document.cookie = 'cookie-consent-granted=; Max-Age=0; path=/; SameSite=Lax'
    }

    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({
      event: 'consent_loaded',
      consent_granted: choice === 'all',
      timestamp: new Date().toISOString()
    })

    if (choice) {
      currentChoice.value = choice
      updateGoogleConsent(choice === 'all')
    } else {
      isVisible.value = true
    }
  }, 1000)
})

onBeforeUnmount(() => {
  window.removeEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openPreferences)
})
</script>

<style scoped>
.cookie-consent-banner {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 48px);
  max-width: 720px;
  background-color: var(--surface-glass);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
  padding: 1.25rem 1.5rem;
  z-index: 99998; /* Just below VLibras (99999) */
  transition: all var(--transition-smooth);
}

.cookie-content {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  align-items: center;
  text-align: center;
}

@media (min-width: 768px) {
  .cookie-content {
    flex-direction: row;
    text-align: left;
    justify-content: space-between;
    gap: 1.5rem;
  }
}

.cookie-text {
  font-family: 'Poppins', sans-serif;
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--text);
  margin: 0;
}

.cookie-current {
  display: block;
  margin-bottom: 0.25rem;
}

.cookie-link {
  color: var(--primary);
  text-decoration: underline;
  font-weight: 500;
  transition: color var(--transition-fast);
}

.cookie-link:hover {
  color: var(--primary-hover);
}

:global([data-theme="dark"]) .cookie-link {
  color: #f5b8f0;
}

.cookie-actions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
}

.btn-cookie {
  padding: 0.6rem 1.15rem;
  font-family: 'Poppins', sans-serif;
  font-size: 0.85rem;
  font-weight: 600;
  border-radius: var(--radius-sm);
  cursor: pointer;
  white-space: nowrap;
  min-height: 44px;
  transition: all var(--transition-fast);
}

/* Animations */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translate(-50%, 30px);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translate(-50%, 20px);
}

@media (prefers-reduced-motion: reduce) {
  .fade-slide-enter-active,
  .fade-slide-leave-active {
    transition: none;
  }
}
</style>
