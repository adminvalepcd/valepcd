<template>
  <div>
    <!-- Anúncio para leitores de tela (o balão aparece sem roubar o foco) -->
    <p class="sr-only" role="status" aria-live="polite">{{ srMessage }}</p>

    <Transition name="news-balloon">
      <aside
        v-if="visible"
        class="news-balloon"
        :aria-labelledby="titleId"
        @keydown.esc="dismiss"
      >
        <span class="news-balloon-icon" aria-hidden="true">🎉</span>
        <div class="news-balloon-body">
          <p :id="titleId" class="news-balloon-title">{{ t('home.newsBalloonTitle') }}</p>
          <p class="news-balloon-text">{{ t('home.newsBalloonText') }}</p>
          <a
            :href="`#${targetId}`"
            class="news-balloon-link"
            :aria-label="t('home.newsBalloonLinkLabel')"
            @click.prevent="goToTarget"
          >
            {{ t('home.newsBalloonLink') }} <span aria-hidden="true">→</span>
          </a>
        </div>
        <button
          type="button"
          class="news-balloon-close"
          :aria-label="t('home.newsBalloonClose')"
          @click="dismiss"
        >
          <span aria-hidden="true">×</span>
        </button>
      </aside>
    </Transition>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({
  /** id do elemento de destino (card do Multei na home). */
  targetId: { type: String, required: true },
  /** Troque a chave a cada nova novidade. Guarda a data (AAAA-MM-DD) em que o balão apareceu. */
  storageKey: { type: String, default: 'vale_novidade_multei_2026_12' },
  /** Último dia (inclusive, horário local) em que o balão pode aparecer. */
  until: { type: String, default: '2026-12-31' }
})

const { t } = useI18n()
const visible = ref(false)
const srMessage = ref('')
const titleId = 'news-balloon-title'
let showTimer = null

// Data local no formato AAAA-MM-DD (comparável como texto)
const todayKey = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Aparece no máximo 1x por dia: a data é gravada assim que o balão é exibido
const markShownToday = () => {
  try {
    localStorage.setItem(props.storageKey, todayKey())
  } catch {}
}

const dismiss = () => {
  visible.value = false
}

const goToTarget = () => {
  const target = document.getElementById(props.targetId)
  dismiss()
  if (!target) return
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
  target.focus({ preventScroll: true })
}

onMounted(() => {
  const today = todayKey()
  if (today > props.until) return
  let lastShown = ''
  try {
    lastShown = localStorage.getItem(props.storageKey) || ''
  } catch {}
  if (lastShown === today) return
  // O aviso de cookies aparece ~1s após a carga: o balão só entra depois que ele for respondido
  const tryShow = () => {
    if (document.getElementById('cookie-consent-banner')) {
      showTimer = setTimeout(tryShow, 800)
      return
    }
    visible.value = true
    markShownToday()
    srMessage.value = `${t('home.newsBalloonTitle')}. ${t('home.newsBalloonText')}`
  }
  showTimer = setTimeout(tryShow, 1500)
})

onBeforeUnmount(() => {
  if (showTimer) clearTimeout(showTimer)
})
</script>

<style scoped>
.news-balloon {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  z-index: 900;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  width: min(360px, calc(100vw - 2rem));
  padding: 1rem 1rem 1rem 1.1rem;
  border-radius: 16px;
  background: var(--surface, #ffffff);
  color: var(--text, #1e293b);
  border: 2px solid var(--primary, #86007D);
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.22);
}

/* Pontinha do balão */
.news-balloon::after {
  content: '';
  position: absolute;
  right: 2rem;
  bottom: -9px;
  width: 16px;
  height: 16px;
  background: var(--surface, #ffffff);
  border-right: 2px solid var(--primary, #86007D);
  border-bottom: 2px solid var(--primary, #86007D);
  transform: rotate(45deg);
}

.news-balloon-icon {
  font-size: 1.6rem;
  line-height: 1;
}

.news-balloon-body {
  flex: 1;
  min-width: 0;
}

.news-balloon-title {
  margin: 0 0 0.2rem;
  font-size: 1rem;
  font-weight: 800;
  color: var(--text, #1e293b);
}

.news-balloon-text {
  margin: 0 0 0.55rem;
  font-size: 0.92rem;
  line-height: 1.45;
  color: var(--text-muted, #475466);
}

.news-balloon-link {
  font-weight: 800;
  font-size: 0.95rem;
  color: var(--primary, #86007D);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.news-balloon-link:hover {
  text-decoration-thickness: 2px;
}

.news-balloon-close {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  margin: -0.35rem -0.35rem 0 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-muted, #475466);
  font-size: 1.5rem;
  line-height: 1;
  cursor: pointer;
}

.news-balloon-close:hover {
  background: var(--primary-muted, rgba(134, 0, 125, 0.12));
  color: var(--text, #1e293b);
}

.news-balloon-link:focus-visible,
.news-balloon-close:focus-visible {
  outline: 3px solid var(--primary, #86007D);
  outline-offset: 2px;
}

:global([data-theme="dark"]) .news-balloon-link {
  color: #f5b8f0;
}

:global([data-theme="dark"]) .news-balloon,
:global([data-theme="dark"]) .news-balloon::after {
  border-color: #f5b8f0;
}

.news-balloon-enter-active,
.news-balloon-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.news-balloon-enter-from,
.news-balloon-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

@media (prefers-reduced-motion: reduce) {
  .news-balloon-enter-active,
  .news-balloon-leave-active {
    transition: none;
  }
}

@media (max-width: 480px) {
  .news-balloon {
    right: 1rem;
    bottom: 1rem;
  }
}
</style>
