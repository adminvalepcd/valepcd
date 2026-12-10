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
    </div>

    <!-- Faixa de destaque full-bleed: Compromisso com os 10 ODS da Agenda 2030 -->
    <div class="impact-ods-band" aria-labelledby="impact-ods-heading">
      <div class="container impact-ods-inner">
        <div class="impact-ods-intro">
          <div class="impact-ods-ratio">
            <span class="impact-ods-ratio-num" aria-hidden="true">10</span>
            <span class="impact-ods-ratio-den" aria-hidden="true">/ 17</span>
            <span class="sr-only">{{ $t('impact.odsRatioSr') }}</span>
          </div>

          <h3 id="impact-ods-heading" class="impact-ods-title">
            {{ $t('impact.odsTitle') }}
          </h3>

          <p class="impact-ods-copy">
            {{ $t('impact.odsCopy') }}
          </p>

          <NuxtLink :to="`${localePath('/institucional/sobre')}#ods`" class="impact-ods-cta">
            <span>{{ $t('impact.odsLink') }}</span>
            <svg
              class="impact-ods-arrow"
              xmlns="http://www.w3.org/2000/svg"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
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

        <ul class="impact-ods-grid" role="list" aria-labelledby="impact-ods-heading">
          <li
            v-for="goal in odsGoals"
            :key="goal.code"
            class="impact-ods-tile"
            :style="{ '--ods-bg': goal.color }"
          >
            <span class="impact-ods-tile-code" aria-hidden="true">{{ goal.code }}</span>
            <span class="impact-ods-tile-name">
              <span class="sr-only">{{ $t('ods.goalCode', { number: goal.number }) }}: </span>{{ $t(`ods.goals.${goal.key}.title`) }}
            </span>
          </li>
        </ul>
      </div>
    </div>

    <div class="container">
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

// Cores da família oficial da Agenda 2030 ajustadas para contraste >= 5.16:1 com texto branco (#FFFFFF)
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

/* ==========================================================================
   FAIXA DE DESTAQUE FULL-BLEED — AGENDA 2030 DA ONU (10 ODS)
   Ancorada no magenta oficial #86007D do Manual da Marca Vale PCD
   ========================================================================== */
.impact-ods-band {
  margin-top: 3.5rem;
  padding: 3.5rem 0;
  background-color: var(--brand-purple, #86007d);
  color: #ffffff;
}

.impact-ods-inner {
  display: grid;
  grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
  gap: 2.5rem;
  align-items: center;
}

.impact-ods-intro {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.9rem;
}

.impact-ods-ratio {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 0.4rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.impact-ods-ratio-num {
  font-size: clamp(3.25rem, 5.5vw, 4.5rem);
  font-weight: 800;
  letter-spacing: -0.04em;
  color: #ffffff;
}

.impact-ods-ratio-den {
  font-size: clamp(1.35rem, 2.4vw, 1.75rem);
  font-weight: 700;
  color: var(--brand-purple-pastel, #f687d4);
}

.impact-ods-title {
  margin: 0;
  font-size: clamp(1.45rem, 2.4vw, 1.85rem);
  font-weight: 700;
  line-height: 1.2;
  color: #ffffff;
  text-wrap: balance;
}

.impact-ods-copy {
  margin: 0;
  font-size: 1rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.92);
  max-width: 38ch;
}

.impact-ods-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  margin-top: 0.5rem;
  min-height: 48px;
  padding: 0.75rem 1.45rem;
  border-radius: 9999px;
  background-color: #ffffff;
  color: #86007d;
  font-size: 0.95rem;
  font-weight: 700;
  text-decoration: none;
  transition: transform 0.18s ease, background-color 0.18s ease;
}

.impact-ods-cta:hover {
  background-color: #fdf2fa;
  transform: translateY(-1px);
}

.impact-ods-cta:focus-visible {
  outline: 3px solid var(--brand-yellow-pastel, #ffec8c);
  outline-offset: 3px;
}

.impact-ods-arrow {
  flex-shrink: 0;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.impact-ods-cta:hover .impact-ods-arrow {
  transform: translateX(3px);
}

/* Mosaico geométrico 5×2 com os 10 azulejos oficiais coloridos da ONU */
.impact-ods-grid {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.65rem;
}

.impact-ods-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 118px;
  padding: 0.85rem 0.8rem;
  border-radius: 12px;
  background-color: var(--ods-bg);
  color: #ffffff;
}

.impact-ods-tile-code {
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.impact-ods-tile-name {
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.28;
  color: #ffffff;
  overflow-wrap: break-word;
}

/* Modo escuro: superfície ameixa profunda derivada do Manual da Marca + CTA rosa terciário AAA */
:global([data-theme="dark"] .impact-ods-band) {
  background-color: #1c1026;
  border-top: 1px solid rgba(246, 135, 212, 0.25);
  border-bottom: 1px solid rgba(246, 135, 212, 0.25);
}

:global([data-theme="dark"] .impact-ods-cta) {
  background-color: #f687d4;
  color: #0f121a;
}

:global([data-theme="dark"] .impact-ods-cta:hover) {
  background-color: #fbb8e6;
}

@media (max-width: 1080px) {
  .impact-ods-inner {
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
  }

  .impact-ods-copy {
    max-width: 62ch;
  }
}

@media (max-width: 720px) {
  .impact-ods-band {
    margin-top: 2.75rem;
    padding: 2.5rem 0;
  }

  .impact-ods-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem;
  }

  .impact-ods-tile {
    min-height: 98px;
    padding: 0.85rem;
  }

  .impact-ods-tile-name {
    font-size: 0.86rem;
  }

  .impact-ods-cta {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .impact-ods-cta,
  .impact-ods-arrow {
    transition: none;
  }
}

.impact-partners {
  margin-top: 3rem;
  text-align: center;
}

.impact-partners-title {
  font-size: 1.1rem;
  font-weight: 700;
  margin-bottom: 1rem;
}
</style>
