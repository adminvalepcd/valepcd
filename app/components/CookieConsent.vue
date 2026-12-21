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
          {{ cookieMessage }}
          <NuxtLink :to="privacyLinkTo" class="cookie-link">
            {{ $t('cookieConsent.linkText') }}
          </NuxtLink>.
        </p>
        <div class="cookie-actions">
          <button
            ref="firstButtonRef"
            type="button"
            class="btn-cookie btn-cookie-symmetric"
            :aria-pressed="currentChoice ? String(currentChoice === 'essentials') : undefined"
            @click="choose('essentials')"
          >
            {{ $t('cookieConsent.essentialsOnly') }}
          </button>
          <button
            id="btn-accept-cookies"
            type="button"
            class="btn-cookie btn-cookie-symmetric"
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
import { computed, ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { getMulteiConsent, setMulteiConsent } from '~/plugins/analytics.client'
import { isMulteiAppRoute } from '~/utils/multeiStandalone'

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

const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()
const isVisible = ref(false)
const currentChoice = ref(null)
const firstButtonRef = ref(null)
let returnFocusEl = null

const isAppScope = computed(() => isMulteiAppRoute(route.path))
const privacyLinkTo = computed(() =>
  isAppScope.value ? '/multei/app/termos#politica-de-privacidade' : localePath('/privacidade')
)
const cookieMessage = computed(() => {
  const msg = t('cookieConsent.message')
  if (!isAppScope.value) return msg
  return msg
    .replace(/no rodapé/gi, 'no menu “Dúvidas?” do mapa')
    .replace(/in the footer/gi, 'in the map “Help?” menu')
    .replace(/en el pie de página/gi, 'en el menú “Dudas?” del mapa')
})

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
    // Sem atraso artificial de 1s: evita empurrar o LCP no mobile quando o banner aparece tarde
    isVisible.value = true
  }
})

onBeforeUnmount(() => {
  window.removeEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openPreferences)
})
</script>

<style scoped>
.cookie-consent-banner {
  position: fixed;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 24px);
  max-width: 760px;
  background-color: var(--surface, #ffffff);
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.22));
  border-radius: 16px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
  padding: 0.85rem 1rem;
  z-index: 99998; /* Just below VLibras (99999) */
  transition: transform 0.18s ease, opacity 0.18s ease;
}

.cookie-content {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  align-items: center;
  text-align: center;
}

@media (min-width: 768px) {
  .cookie-consent-banner {
    bottom: 16px;
    width: calc(100% - 32px);
    padding: 1.15rem 1.4rem;
  }

  .cookie-content {
    flex-direction: row;
    text-align: left;
    justify-content: space-between;
    gap: 1.5rem;
  }
}

.cookie-text {
  font-family: 'Poppins', 'Poppins Fallback', sans-serif;
  font-size: 0.82rem;
  line-height: 1.4;
  color: var(--text);
  margin: 0;
}

@media (min-width: 768px) {
  .cookie-text {
    font-size: 0.9rem;
    line-height: 1.5;
  }
}

.cookie-current {
  display: block;
  margin-bottom: 0.25rem;
}

.cookie-link {
  color: var(--primary-ink, #86007d);
  text-decoration: underline;
  text-underline-offset: 3px;
  font-weight: 700;
  transition: opacity var(--transition-fast);
}

.cookie-link:hover {
  opacity: 0.85;
}

.cookie-actions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
}

.btn-cookie {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.6rem 1.15rem;
  font-family: 'Poppins', 'Poppins Fallback', sans-serif;
  font-size: 0.86rem;
  font-weight: 700;
  border-radius: 9999px;
  cursor: pointer;
  white-space: nowrap;
  min-height: 44px;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

/* Peso visual simétrico entre "Apenas essenciais" e "Aceitar todos" (LGPD) */
.btn-cookie-symmetric {
  background: var(--surface, #ffffff);
  color: var(--primary-ink, #86007d);
  border: 1.5px solid var(--primary-ink, #86007d);
}

.btn-cookie-symmetric:hover,
.btn-cookie-symmetric[aria-pressed='true'] {
  background: var(--primary, #86007d);
  border-color: var(--primary, #86007d);
  color: #ffffff;
}

:global([data-theme="dark"] .btn-cookie-symmetric:hover),
:global([data-theme="dark"] .btn-cookie-symmetric[aria-pressed='true']) {
  background: #f687d4;
  border-color: #f687d4;
  color: #0f121a;
}

/* Animations */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translate(-50%, 14px);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translate(-50%, 14px);
}

@media (prefers-reduced-motion: reduce) {
  .fade-slide-enter-active,
  .fade-slide-leave-active {
    transition: none;
  }
}
</style>
