<template>
  <section class="partner-city-summary" aria-labelledby="partner-summary-heading">
    <div class="summary-heading-row">
      <h3 id="partner-summary-heading" class="summary-heading">
        <template v-if="title">{{ title }}</template>
        <template v-else>Resumo</template>
        <span v-if="periodLabel" class="summary-period">({{ periodLabel }})</span>
      </h3>
      <span v-if="scopeNote" class="summary-scope-note">{{ scopeNote }}</span>
    </div>
    <dl class="summary-grid" :class="{ 'has-app-installs': Boolean(appInstalls) }">
      <div class="summary-card summary-card-open">
        <dt class="summary-label">Abertas</dt>
        <dd class="summary-value tabular-nums">
          {{ openCount }}
          <span class="summary-sub tabular-nums">
            {{ openUrbanaCount }} mobilidade urbana · {{ openTransitoCount }} trânsito
          </span>
        </dd>
      </div>
      <div class="summary-card summary-card-fixed">
        <dt class="summary-label">Corrigidas</dt>
        <dd class="summary-value tabular-nums">{{ resolvedCount }}</dd>
      </div>
      <div class="summary-card">
        <dt class="summary-label">Tempo médio de correção</dt>
        <dd class="summary-value tabular-nums">
          <template v-if="averageResolutionDays === null">
            <span aria-hidden="true">—</span>
            <span class="sr-only">Sem correções no período</span>
          </template>
          <template v-else-if="averageResolutionDays < 1">Menos de 1 dia</template>
          <template v-else-if="Math.round(averageResolutionDays) === 1">1 dia</template>
          <template v-else>{{ Math.round(averageResolutionDays) }} dias</template>
        </dd>
      </div>
      <div class="summary-card">
        <dt class="summary-label">Bairro com mais ocorrências</dt>
        <dd class="summary-value summary-value-text">
          <template v-if="topBairro">
            {{ topBairro.label }}
            <span class="summary-sub tabular-nums">
              {{ topBairro.count }} {{ topBairro.count === 1 ? 'ocorrência' : 'ocorrências' }}
            </span>
          </template>
          <template v-else>
            <span aria-hidden="true">—</span>
            <span class="sr-only">Sem bairro informado</span>
          </template>
        </dd>
      </div>
      <div v-if="appInstalls" class="summary-card summary-card-installs">
        <dt class="summary-label">Instalações do app</dt>
        <dd class="summary-value tabular-nums">
          {{ appInstalls.total }}
          <span class="summary-sub tabular-nums">
            {{ appInstalls.android }} Android · {{ appInstalls.ios }} iOS · {{ appInstalls.desktop }} desktop
          </span>
        </dd>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ReportedIncident } from '~/types';
import { computeCriticalPoints, isIncidentOpen, parseIncidentTime } from '~/utils/multeiCriticalPoints';

const props = withDefaults(
  defineProps<{
    incidents: ReportedIncident[];
    title?: string;
    periodLabel?: string;
    scopeNote?: string;
    appInstalls?: {
      total: number;
      android: number;
      ios: number;
      desktop: number;
    } | null;
  }>(),
  {
    title: '',
    periodLabel: '',
    scopeNote: '',
    appInstalls: null
  }
);

const openIncidents = computed(() => props.incidents.filter((inc) => isIncidentOpen(inc)));
const openCount = computed(() => openIncidents.value.length);
const openUrbanaCount = computed(
  () => openIncidents.value.filter((inc) => inc.natureza === 'urbana').length
);
const openTransitoCount = computed(() => openCount.value - openUrbanaCount.value);
const resolvedCount = computed(() => props.incidents.length - openCount.value);

const averageResolutionDays = computed<number | null>(() => {
  let total = 0;
  let count = 0;
  for (const inc of props.incidents) {
    if (isIncidentOpen(inc)) continue;
    const start = parseIncidentTime(inc.timestamp);
    const end = parseIncidentTime(inc.data_resolucao);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) continue;
    total += (end - start) / 86400000;
    count++;
  }
  return count > 0 ? total / count : null;
});

const topBairro = computed(() => {
  const [first] = computeCriticalPoints(props.incidents, { groupBy: 'bairro', top: 1 });
  return first || null;
});
</script>

<style scoped>
.partner-city-summary {
  margin-bottom: 1.15rem;
}

.summary-heading-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.25rem 0.65rem;
  margin-bottom: 0.6rem;
}

.summary-heading {
  font-size: 0.96rem;
  font-weight: 700;
  margin: 0;
  color: var(--pp-text-primary);
}

.summary-period {
  font-weight: 500;
  color: var(--pp-text-secondary);
  margin-left: 0.3rem;
}

.summary-scope-note {
  font-size: 0.78rem;
  font-weight: 400;
  color: var(--pp-text-secondary);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.8rem;
  margin: 0;
}

.summary-grid.has-app-installs {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.summary-card {
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 14px;
  padding: 0.85rem 1rem;
  display: flex;
  flex-direction: column-reverse;
  justify-content: flex-end;
  gap: 0.22rem;
}

.summary-card-open {
  border-color: var(--pp-amber-border);
}

.summary-card-fixed {
  border-color: var(--pp-green-border);
}

.summary-card-installs {
  border-color: var(--pp-selected-border);
}

.summary-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.summary-value {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--pp-text-primary);
  font-variant-numeric: tabular-nums;
}

.summary-value-text {
  font-size: 1rem;
  overflow-wrap: anywhere;
}

.summary-sub {
  display: block;
  margin-top: 0.2rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--pp-text-secondary);
}

@media (max-width: 1180px) {
  .summary-grid.has-app-installs {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
  }
}

@media (max-width: 960px) {
  .summary-grid,
  .summary-grid.has-app-installs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .summary-grid,
  .summary-grid.has-app-installs {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
