<template>
  <!-- Seção de impacto / prova social da home (aprovada) -->
  <section class="impact-section" aria-labelledby="impact-title">
    <div class="container">
      <span class="badge flex-center-self">{{ $t('impact.badge') }}</span>
      <h2 id="impact-title" class="section-title text-center">{{ $t('impact.title') }}</h2>
      <p class="section-subtitle text-center">{{ $t('impact.subtitle') }}</p>

      <ul class="impact-grid" role="list">
        <li v-for="item in stats" :key="item.key" class="impact-card glass">
          <span class="impact-icon" aria-hidden="true">{{ item.icon }}</span>
          <span class="impact-value">{{ item.value }}</span>
          <span class="impact-label">{{ item.label }}</span>
        </li>
      </ul>

      <!-- Faixa enxuta da Agenda 2030 da ONU (leva à seção completa em Sobre Nós) -->
      <div class="impact-ods-strip">
        <div class="impact-ods-main">
          <div class="impact-ods-emblems" aria-hidden="true">
            <span
              v-for="badge in odsPreviewBadges"
              :key="badge.code"
              class="impact-ods-chip"
              :style="{ '--ods-bg': badge.color }"
            >
              {{ badge.code }}
            </span>
            <span class="impact-ods-more">+6</span>
          </div>
          <p class="impact-ods-copy">
            {{ $t('impact.odsCopy') }}
          </p>
        </div>

        <NuxtLink :to="`${localePath('/institucional/sobre')}#ods`" class="impact-ods-link">
          <span>{{ $t('impact.odsLink') }}</span>
          <svg
            class="impact-ods-arrow"
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </NuxtLink>
      </div>

      <div class="impact-partners">
        <h3 class="impact-partners-title">{{ $t('impact.partnersTitle') }}</h3>
        <LogoCarousel id-prefix="impacto-parceiros" />
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'

const { t } = useI18n()
const localePath = useLocalePath()
const yearsActive = new Date().getFullYear() - 2020

const odsPreviewBadges = [
  { code: '03', color: '#2E7D20' },
  { code: '08', color: '#A21942' },
  { code: '10', color: '#C8115D' },
  { code: '11', color: '#9C5700' }
]

const stats = computed(() => [
  { key: 'years', icon: '🗓️', value: t('impact.yearsValue', { years: yearsActive }), label: t('impact.yearsLabel') },
  { key: 'sessions', icon: '💬', value: t('impact.sessionsValue'), label: t('impact.sessionsLabel') },
  { key: 'people', icon: '🤝', value: t('impact.peopleValue'), label: t('impact.peopleLabel') },
  { key: 'companies', icon: '🏢', value: t('impact.companiesValue'), label: t('impact.companiesLabel') }
])
</script>

<style scoped>
.impact-section {
  padding: 5rem 0;
  background: linear-gradient(180deg, transparent, rgba(134, 0, 125, 0.05), transparent);
}

.flex-center-self {
  margin: 0 auto 1rem auto;
  display: table;
}

.section-title {
  font-size: clamp(1.8rem, 3.5vw, 2.6rem);
  font-weight: 800;
  margin-bottom: 0.5rem;
}

.section-subtitle {
  margin: 0 auto 3rem;
  font-size: 1.15rem;
  color: var(--text-muted);
  max-width: 700px;
}

.text-center {
  text-align: center;
}

.impact-grid {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.25rem;
}

@media (max-width: 960px) {
  .impact-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .impact-grid {
    grid-template-columns: 1fr;
  }
}

.impact-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  padding: 1.75rem 1.25rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  text-align: center;
}

.impact-icon {
  font-size: 1.6rem;
}

.impact-value {
  font-size: clamp(1.8rem, 3vw, 2.4rem);
  font-weight: 900;
  color: var(--primary);
  font-variant-numeric: tabular-nums;
}

.impact-label {
  font-size: 0.95rem;
  color: var(--text-muted);
  line-height: 1.4;
}





.impact-ods-strip {
  margin-top: 2.25rem;
  padding: 1.25rem 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem 1.75rem;
}

.impact-ods-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem 1.15rem;
  min-width: 0;
  flex: 1 1 320px;
}

.impact-ods-emblems {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.impact-ods-chip,
.impact-ods-more {
  width: 32px;
  height: 32px;
  border-radius: 7px;
  font-size: 0.8rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.impact-ods-chip {
  background-color: var(--ods-bg);
  color: #ffffff;
}

.impact-ods-more {
  background-color: var(--surface);
  color: var(--text);
  border: 1px solid var(--border-strong);
}

.impact-ods-copy {
  margin: 0;
  font-size: 0.98rem;
  line-height: 1.5;
  color: var(--text);
  max-width: 58ch;
}

.impact-ods-link {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--primary);
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1.5px;
  white-space: nowrap;
  flex-shrink: 0;
}

.impact-ods-link:hover {
  color: var(--primary-hover);
}

.impact-ods-arrow {
  flex-shrink: 0;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.impact-ods-link:hover .impact-ods-arrow {
  transform: translateX(3px);
}

:global([data-theme="dark"] .impact-ods-link) {
  color: #f5b8f0;
}

:global([data-theme="dark"] .impact-ods-link:hover) {
  color: #ffffff;
}

@media (prefers-reduced-motion: reduce) {
  .impact-ods-arrow {
    transition: none;
  }
}

.impact-partners {
  margin-top: 2.5rem;
  text-align: center;
}

.impact-partners-title {
  font-size: 1.1rem;
  font-weight: 700;
  margin-bottom: 1rem;
}


</style>
