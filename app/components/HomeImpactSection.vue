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
        <div class="impact-ods-header">
          <p id="impact-ods-heading" class="impact-ods-copy">
            {{ $t('impact.odsCopy') }}
          </p>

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

        <ul class="impact-ods-list" role="list" aria-labelledby="impact-ods-heading">
          <li v-for="goal in odsGoals" :key="goal.code" class="impact-ods-item">
            <span
              class="impact-ods-chip"
              :style="{ '--ods-bg': goal.color }"
              aria-hidden="true"
            >
              {{ goal.code }}
            </span>
            <span class="impact-ods-name">
              <span class="sr-only">{{ $t('ods.goalCode', { number: goal.number }) }}: </span>{{ $t(`ods.goals.${goal.key}.title`) }}
            </span>
          </li>
        </ul>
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

const odsGoals = [
  { number: 3, code: '03', key: 'sdg3', color: '#2E7D20' },
  { number: 4, code: '04', key: 'sdg4', color: '#C5192D' },
  { number: 5, code: '05', key: 'sdg5', color: '#C72C16' },
  { number: 8, code: '08', key: 'sdg8', color: '#A21942' },
  { number: 9, code: '09', key: 'sdg9', color: '#B8430E' },
  { number: 10, code: '10', key: 'sdg10', color: '#C8115D' },
  { number: 11, code: '11', key: 'sdg11', color: '#9C5700' },
  { number: 12, code: '12', key: 'sdg12', color: '#8A6012' },
  { number: 13, code: '13', key: 'sdg13', color: '#356E3A' },
  { number: 16, code: '16', key: 'sdg16', color: '#00689D' }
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
  padding: 1.5rem 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.impact-ods-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1.5rem;
}

.impact-ods-copy {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.5;
  color: var(--text);
  max-width: 62ch;
}

.impact-ods-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem 0.65rem;
}

.impact-ods-item {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  max-width: 100%;
  padding: 0.35rem 0.75rem 0.35rem 0.35rem;
  background-color: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
}

.impact-ods-chip {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background-color: var(--ods-bg);
  color: #ffffff;
  font-size: 0.76rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.impact-ods-name {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--text);
  min-width: 0;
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
