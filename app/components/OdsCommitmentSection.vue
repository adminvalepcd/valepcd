<template>
  <section id="ods" class="section ods-section" aria-labelledby="ods-title">
    <header class="ods-header">
      <h2 id="ods-title" class="ods-title">
        {{ $t('ods.title') }}
      </h2>
      <p class="ods-lead">
        {{ $t('ods.lead') }}
      </p>
    </header>

    <!-- 4 ODS centrais ligados diretamente às frentes do Vale PcD -->
    <ul class="ods-primary-grid" role="list" :aria-label="$t('ods.primaryListLabel')">
      <li v-for="goal in primaryGoals" :key="goal.code" class="ods-primary-item">
        <div class="ods-primary-head">
          <span
            class="ods-emblem"
            :style="{ '--ods-bg': goal.color }"
            aria-hidden="true"
          >
            {{ goal.code }}
          </span>
          <div class="ods-primary-headings">
            <span class="ods-code-label">{{ $t('ods.goalCode', { number: goal.number }) }}</span>
            <h3 class="ods-goal-title">{{ $t(`ods.goals.${goal.key}.title`) }}</h3>
          </div>
        </div>

        <p class="ods-goal-desc">
          {{ $t(`ods.goals.${goal.key}.desc`) }}
        </p>

        <NuxtLink :to="localePath(goal.to)" class="ods-goal-link">
          <span>{{ $t(`ods.goals.${goal.key}.cta`) }}</span>
          <svg
            class="ods-link-arrow"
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
      </li>
    </ul>

    <!-- 6 ODS transversais em lista editorial enxuta -->
    <div class="ods-secondary-block">
      <h3 class="ods-secondary-heading">
        {{ $t('ods.secondaryTitle') }}
      </h3>

      <ul class="ods-secondary-list" role="list">
        <li v-for="goal in secondaryGoals" :key="goal.code" class="ods-secondary-row">
          <span
            class="ods-emblem ods-emblem-sm"
            :style="{ '--ods-bg': goal.color }"
            aria-hidden="true"
          >
            {{ goal.code }}
          </span>
          <div class="ods-secondary-copy">
            <h4 class="ods-secondary-title">
              <span class="ods-inline-code">{{ $t('ods.goalCode', { number: goal.number }) }}</span>
              <span class="ods-inline-sep" aria-hidden="true">·</span>
              <span>{{ $t(`ods.goals.${goal.key}.title`) }}</span>
            </h4>
            <p class="ods-secondary-desc">
              {{ $t(`ods.goals.${goal.key}.desc`) }}
            </p>
          </div>
        </li>
      </ul>
    </div>

    <!-- Referência externa no Bora Impactar -->
    <footer class="ods-source-bar">
      <p class="ods-source-text">
        {{ $t('ods.boraNote') }}
      </p>
      <a
        href="https://boraimpactar.org/p/vale-pcd#sobre"
        target="_blank"
        rel="noopener noreferrer"
        class="ods-source-link"
      >
        <span>{{ $t('ods.boraCta') }}</span>
        <NewWindowIcon />
      </a>
    </footer>
  </section>
</template>

<script setup lang="ts">
const localePath = useLocalePath();

interface PrimaryOdsGoal {
  number: number;
  code: string;
  key: string;
  color: string;
  to: string;
}

interface SecondaryOdsGoal {
  number: number;
  code: string;
  key: string;
  color: string;
}

// Cores da família oficial da Agenda 2030 ajustadas para contraste >= 5:1 com texto branco (WCAG 2.2)
const primaryGoals: PrimaryOdsGoal[] = [
  { number: 3, code: '03', key: 'sdg3', color: '#2E7D20', to: '/psicoterapia' },
  { number: 10, code: '10', key: 'sdg10', color: '#C8115D', to: '/blog' },
  { number: 8, code: '08', key: 'sdg8', color: '#A21942', to: '/servicos' },
  { number: 11, code: '11', key: 'sdg11', color: '#9C5700', to: '/multei' }
];

const secondaryGoals: SecondaryOdsGoal[] = [
  { number: 4, code: '04', key: 'sdg4', color: '#C5192D' },
  { number: 5, code: '05', key: 'sdg5', color: '#C72C16' },
  { number: 9, code: '09', key: 'sdg9', color: '#B8430E' },
  { number: 12, code: '12', key: 'sdg12', color: '#8A6012' },
  { number: 13, code: '13', key: 'sdg13', color: '#356E3A' },
  { number: 16, code: '16', key: 'sdg16', color: '#00689D' }
];
</script>

<style scoped>
.ods-section {
  scroll-margin-top: 104px;
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}

.ods-header {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  max-width: 72ch;
}

.ods-title {
  font-size: clamp(1.8rem, 3.2vw, 2.5rem);
  line-height: 1.18;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
  text-wrap: balance;
}

.ods-lead {
  font-size: 1.12rem;
  line-height: 1.7;
  color: var(--text-muted);
  max-width: 68ch;
}

/* 4 ODS centrais: grade 2x2 limpa e escaneável */
.ods-primary-grid {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
}

.ods-primary-item {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.75rem;
  background-color: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: border-color var(--transition-fast), box-shadow var(--transition-smooth);
}

.ods-primary-item:hover {
  border-color: var(--border-hover);
  box-shadow: var(--shadow-md);
}

.ods-primary-head {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.ods-emblem {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 10px;
  background-color: var(--ods-bg);
  color: #ffffff;
  font-size: 1.2rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ods-emblem-sm {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  font-size: 0.96rem;
}

.ods-primary-headings {
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
  min-width: 0;
}

.ods-code-label {
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.ods-goal-title {
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.25;
  color: var(--text);
}

.ods-goal-desc {
  font-size: 0.98rem;
  line-height: 1.65;
  color: var(--text-muted);
  margin: 0;
  flex: 1 1 auto;
}

.ods-goal-link {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  align-self: flex-start;
  min-height: 40px;
  padding: 0.25rem 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--primary);
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1.5px;
  transition: color var(--transition-fast);
}

.ods-goal-link:hover {
  color: var(--primary-hover);
}

.ods-link-arrow {
  flex-shrink: 0;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.ods-goal-link:hover .ods-link-arrow {
  transform: translateX(3px);
}

/* 6 ODS transversais: lista editorial sem caixas aninhadas */
.ods-secondary-block {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding-top: 1rem;
}

.ods-secondary-heading {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.ods-secondary-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 2.5rem;
  border-top: 1px solid var(--border);
}

.ods-secondary-row {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
  padding: 1.15rem 0;
  border-bottom: 1px solid var(--border);
}

.ods-secondary-copy {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.ods-secondary-title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.35;
  color: var(--text);
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.35rem;
}

.ods-inline-code {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.ods-inline-sep {
  color: var(--text-muted);
}

.ods-secondary-desc {
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--text-muted);
  margin: 0;
}

/* Referência Bora Impactar */
.ods-source-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--border);
}

.ods-source-text {
  font-size: 0.92rem;
  line-height: 1.5;
  color: var(--text-muted);
  margin: 0;
  max-width: 62ch;
}

.ods-source-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-size: 0.94rem;
  font-weight: 600;
  color: var(--primary);
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1.5px;
  white-space: nowrap;
}

.ods-source-link:hover {
  color: var(--primary-hover);
}

:global([data-theme="dark"] .ods-goal-link),
:global([data-theme="dark"] .ods-source-link) {
  color: #f5b8f0;
}

:global([data-theme="dark"] .ods-goal-link:hover),
:global([data-theme="dark"] .ods-source-link:hover) {
  color: #ffffff;
}

@media (max-width: 820px) {
  .ods-primary-grid,
  .ods-secondary-list {
    grid-template-columns: minmax(0, 1fr);
  }

  .ods-primary-item {
    padding: 1.35rem;
  }
}

@media (max-width: 960px) {
  .ods-section {
    scroll-margin-top: 84px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ods-primary-item,
  .ods-link-arrow {
    transition: none;
  }
}
</style>
