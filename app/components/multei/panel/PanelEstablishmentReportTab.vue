<template>
  <section class="estab-report-section" aria-labelledby="estab-report-heading">
    <!-- Cabeçalho + seletor de granularidade (Por mês / Por ano) + exportação -->
    <div class="estab-report-header">
      <div class="estab-report-header-copy">
        <h2 id="estab-report-heading" class="estab-report-title">
          Relatório · {{ establishment?.nome || userProfile?.estabelecimentoNome || 'Estabelecimento parceiro' }}
        </h2>
        <p class="estab-report-subtitle">
          Evolução de ocorrências, atuações no dia, não resolvidas e registros fora do perímetro.
        </p>
      </div>

      <div class="estab-report-controls">
        <div class="estab-granularity-switch" role="group" aria-label="Agrupamento do gráfico">
          <button
            type="button"
            class="estab-gran-btn"
            :class="{ 'is-active': granularity === 'month' }"
            :aria-pressed="granularity === 'month'"
            @click="granularity = 'month'"
          >
            Por mês
          </button>
          <button
            type="button"
            class="estab-gran-btn"
            :class="{ 'is-active': granularity === 'year' }"
            :aria-pressed="granularity === 'year'"
            @click="granularity = 'year'"
          >
            Por ano
          </button>
        </div>

        <label v-if="granularity === 'month'" class="estab-year-select-wrap">
          <span class="sr-only">Selecionar ano do relatório</span>
          <PanelIcon name="calendar" :size="14" />
          <select
            v-model.number="selectedYear"
            class="estab-year-select"
            aria-label="Ano do relatório"
          >
            <option v-for="y in report.availableYears" :key="y" :value="y">
              {{ y }}
            </option>
          </select>
        </label>

        <button
          type="button"
          class="estab-report-btn"
          :disabled="isLoading || report.buckets.length === 0"
          @click="handleExportCsv"
        >
          <PanelIcon name="download" :size="15" />
          <span>Exportar CSV</span>
        </button>

        <button
          type="button"
          class="estab-report-btn"
          :disabled="isLoading"
          @click="loadData()"
        >
          <PanelIcon name="refresh" :size="15" />
          <span>{{ isLoading ? 'Atualizando...' : 'Atualizar' }}</span>
        </button>
      </div>
    </div>

    <!-- Banner de erro de carregamento -->
    <div v-if="loadError" class="panel-load-error-banner" role="alert">
      <div class="panel-load-error-copy">
        <PanelIcon name="alert-triangle" :size="18" />
        <div>
          <strong>Não foi possível carregar o relatório</strong>
          <p>{{ loadError }}</p>
        </div>
      </div>
      <button type="button" class="btn-retry-load" @click="loadData()">Tentar novamente</button>
    </div>

    <!-- Skeleton inicial -->
    <div v-if="isLoading && !hasLoadedOnce" class="estab-report-skeleton" aria-busy="true" aria-label="Carregando relatório">
      <div class="estab-report-kpi-grid">
        <div v-for="n in 4" :key="n" class="panel-skeleton-card">
          <div class="panel-skeleton-line is-title"></div>
          <div class="panel-skeleton-line"></div>
        </div>
      </div>
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-title"></div>
        <div class="panel-skeleton-line is-media"></div>
      </div>
    </div>

    <template v-else>
      <!-- 4 números consolidados do período (Ocorrências, Resolvidas, Não resolvidas, Fora do perímetro) -->
      <dl class="estab-report-kpi-grid" aria-label="Totais do período selecionado">
        <div class="estab-report-kpi is-total">
          <dt class="estab-report-kpi-label">Ocorrências</dt>
          <dd class="estab-report-kpi-value tabular-nums">{{ report.totals.ocorrencias }}</dd>
          <dd class="estab-report-kpi-sub tabular-nums">
            {{ report.totals.noPerimetro }} no perímetro<template v-if="report.totals.pendentesHoje > 0">
              · {{ report.totals.pendentesHoje }} pendente{{ report.totals.pendentesHoje === 1 ? '' : 's' }} hoje
            </template>
          </dd>
        </div>

        <div class="estab-report-kpi is-resolved">
          <dt class="estab-report-kpi-label">Resolvidas</dt>
          <dd class="estab-report-kpi-value tabular-nums">
            {{ report.totals.resolvidas }}
            <span v-if="report.totals.taxaResolucaoPct !== null" class="estab-report-kpi-pct">
              ({{ report.totals.taxaResolucaoPct }}%)
            </span>
          </dd>
          <dd class="estab-report-kpi-sub tabular-nums">
            <template v-if="avgResponseLabel">
              atuação no dia · média {{ avgResponseLabel }}
            </template>
            <template v-else>
              atuação publicada dentro do dia
            </template>
          </dd>
        </div>

        <div class="estab-report-kpi is-unresolved">
          <dt class="estab-report-kpi-label">Não resolvidas</dt>
          <dd class="estab-report-kpi-value tabular-nums">{{ report.totals.naoResolvidas }}</dd>
          <dd class="estab-report-kpi-sub">passaram de 23:59 sem atuação</dd>
        </div>

        <div class="estab-report-kpi is-out">
          <dt class="estab-report-kpi-label">Fora do perímetro</dt>
          <dd class="estab-report-kpi-value tabular-nums">{{ report.totals.foraPerimetro }}</dd>
          <dd class="estab-report-kpi-sub tabular-nums">
            <template v-if="report.totals.ocorrencias > 0">
              {{ outOfScopePct }}% dos registros recebidos
            </template>
            <template v-else>
              descartadas fora da área
            </template>
          </dd>
        </div>
      </dl>

      <!-- Card do Gráfico de Linha por Ano / Mês -->
      <section class="estab-report-card" aria-labelledby="estab-chart-title">
        <div class="estab-chart-header">
          <div>
            <h3 id="estab-chart-title" class="estab-card-title">
              {{ granularity === 'month' ? `Evolução mensal em ${report.selectedYear}` : 'Evolução por ano' }}
            </h3>
            <p class="estab-card-sub">
              Selecione um período no gráfico ou na tabela para ver os números exatos. Clique nas legendas para filtrar séries.
            </p>
          </div>

          <div class="estab-chart-legend" role="group" aria-label="Séries visíveis no gráfico">
            <button
              v-for="series in SERIES_META"
              :key="series.key"
              type="button"
              class="estab-legend-chip"
              :class="[`is-${series.key}`, { 'is-off': !visibleSeries[series.key] }]"
              :aria-pressed="visibleSeries[series.key]"
              @click="toggleSeries(series.key)"
            >
              <span
                class="estab-legend-swatch"
                :class="[`is-${series.key}`, { 'is-dashed': series.dashed }]"
                aria-hidden="true"
              ></span>
              <span>{{ series.label }}</span>
            </button>
          </div>
        </div>

        <!-- Faixa interativa com os números exatos do mês/ano focado -->
        <div v-if="activeBucket" class="estab-focus-strip" aria-live="polite">
          <span class="estab-focus-period">{{ activeBucket.label }}</span>
          <div class="estab-focus-metrics">
            <span class="estab-focus-metric is-ocorrencias tabular-nums">
              Ocorrências: <strong>{{ activeBucket.ocorrencias }}</strong>
            </span>
            <span class="estab-focus-metric is-resolvidas tabular-nums">
              Resolvidas: <strong>{{ activeBucket.resolvidas }}</strong>
            </span>
            <span class="estab-focus-metric is-naoResolvidas tabular-nums">
              Não resolvidas: <strong>{{ activeBucket.naoResolvidas }}</strong>
            </span>
            <span class="estab-focus-metric is-foraPerimetro tabular-nums">
              Fora do perímetro: <strong>{{ activeBucket.foraPerimetro }}</strong>
            </span>
            <span v-if="activeBucket.pendentesHoje > 0" class="estab-focus-metric is-pending tabular-nums">
              Pendentes hoje: <strong>{{ activeBucket.pendentesHoje }}</strong>
            </span>
          </div>
        </div>

        <!-- Gráfico SVG responsivo -->
        <div class="estab-chart-stage">
          <svg
            :viewBox="`0 0 ${CHART_W} ${CHART_H}`"
            class="estab-line-svg"
            role="img"
            :aria-label="chartAriaLabel"
            preserveAspectRatio="xMidYMid meet"
          >
            <!-- Linhas de grade horizontais + eixo Y inteiro -->
            <g class="chart-grid">
              <template v-for="tick in yTicks" :key="tick.value">
                <line
                  :x1="PAD_L"
                  :x2="CHART_W - PAD_R"
                  :y1="tick.y"
                  :y2="tick.y"
                  class="chart-gridline"
                  :class="{ 'is-zero': tick.value === 0 }"
                />
                <text
                  :x="PAD_L - 10"
                  :y="tick.y + 4"
                  text-anchor="end"
                  class="chart-axis-text tabular-nums"
                >
                  {{ tick.value }}
                </text>
              </template>
            </g>

            <!-- Coluna destacada do período ativo -->
            <rect
              v-if="activeColumnHighlight"
              :x="activeColumnHighlight.x"
              :y="PAD_T"
              :width="activeColumnHighlight.width"
              :height="PLOT_H"
              rx="8"
              class="chart-active-band"
            />

            <!-- Linhas das 4 séries -->
            <g v-for="series in activeSeriesPaths" :key="series.key">
              <path
                v-if="series.pathD"
                :d="series.pathD"
                fill="none"
                class="chart-line"
                :class="[`is-${series.key}`, { 'is-dashed': series.dashed }]"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <circle
                v-for="(pt, idx) in series.points"
                :key="`${series.key}-${idx}`"
                :cx="pt.x"
                :cy="pt.y"
                :r="idx === activeBucketIndex ? 5.5 : 3.6"
                class="chart-dot"
                :class="[`is-${series.key}`, { 'is-active': idx === activeBucketIndex }]"
              />
            </g>

            <!-- Rótulos do eixo X -->
            <g class="chart-x-labels">
              <text
                v-for="(b, idx) in chartPointsMeta"
                :key="`xl-${b.bucket.key}`"
                :x="b.x"
                :y="CHART_H - 14"
                text-anchor="middle"
                class="chart-axis-text"
                :class="{ 'is-active': idx === activeBucketIndex }"
              >
                {{ b.bucket.shortLabel }}
              </text>
            </g>

            <!-- Áreas clicáveis/focáveis por coluna (mouse, toque e teclado) -->
            <g>
              <rect
                v-for="(col, idx) in chartHitColumns"
                :key="`hit-${col.bucket.key}`"
                :x="col.x"
                :y="PAD_T"
                :width="col.width"
                :height="PLOT_H + 24"
                fill="transparent"
                class="chart-hit-col"
                tabindex="0"
                role="button"
                :aria-label="`${col.bucket.label}: ${col.bucket.ocorrencias} ocorrências, ${col.bucket.resolvidas} resolvidas, ${col.bucket.naoResolvidas} não resolvidas, ${col.bucket.foraPerimetro} fora do perímetro`"
                @mouseenter="activeBucketIndex = idx"
                @focus="activeBucketIndex = idx"
                @click="activeBucketIndex = idx"
                @keydown.enter.prevent="activeBucketIndex = idx"
                @keydown.space.prevent="activeBucketIndex = idx"
              />
            </g>
          </svg>
        </div>
      </section>

      <!-- Grade inferior: Tabela detalhada por mês/ano + Distribuição por piso/setor -->
      <div class="estab-report-bottom-grid" :class="{ 'has-floors': report.floorsBreakdown.length > 0 }">
        <section class="estab-report-card" aria-labelledby="estab-table-title">
          <div class="estab-card-head-row">
            <h3 id="estab-table-title" class="estab-card-title">
              {{ granularity === 'month' ? `Detalhamento mensal (${report.selectedYear})` : 'Detalhamento por ano' }}
            </h3>
            <span class="estab-card-count tabular-nums">
              {{ report.buckets.length }} {{ granularity === 'month' ? 'meses' : report.buckets.length === 1 ? 'ano' : 'anos' }}
            </span>
          </div>

          <div class="estab-table-scroll">
            <table class="estab-report-table">
              <thead>
                <tr>
                  <th scope="col">{{ granularity === 'month' ? 'Mês' : 'Ano' }}</th>
                  <th scope="col" class="num-col">Ocorrências</th>
                  <th scope="col" class="num-col">Resolvidas</th>
                  <th scope="col" class="num-col">Não resolvidas</th>
                  <th scope="col" class="num-col">Fora do perímetro</th>
                  <th scope="col" class="num-col">Taxa de atuação</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(bucket, idx) in report.buckets"
                  :key="bucket.key"
                  :class="{
                    'is-selected-row': idx === activeBucketIndex,
                    'is-empty-row': bucket.ocorrencias === 0
                  }"
                  @click="activeBucketIndex = idx"
                >
                  <th scope="row" class="period-cell">{{ bucket.label }}</th>
                  <td class="num-col tabular-nums">
                    <strong>{{ bucket.ocorrencias }}</strong>
                  </td>
                  <td class="num-col tabular-nums is-resolved-cell">{{ bucket.resolvidas }}</td>
                  <td class="num-col tabular-nums is-unresolved-cell">{{ bucket.naoResolvidas }}</td>
                  <td class="num-col tabular-nums is-out-cell">{{ bucket.foraPerimetro }}</td>
                  <td class="num-col tabular-nums">
                    <template v-if="bucket.taxaResolucaoPct !== null">{{ bucket.taxaResolucaoPct }}%</template>
                    <template v-else>—</template>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total do período</th>
                  <td class="num-col tabular-nums"><strong>{{ report.totals.ocorrencias }}</strong></td>
                  <td class="num-col tabular-nums is-resolved-cell"><strong>{{ report.totals.resolvidas }}</strong></td>
                  <td class="num-col tabular-nums is-unresolved-cell"><strong>{{ report.totals.naoResolvidas }}</strong></td>
                  <td class="num-col tabular-nums is-out-cell"><strong>{{ report.totals.foraPerimetro }}</strong></td>
                  <td class="num-col tabular-nums">
                    <strong>
                      <template v-if="report.totals.taxaResolucaoPct !== null">{{ report.totals.taxaResolucaoPct }}%</template>
                      <template v-else>—</template>
                    </strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <!-- Ranking de pisos/setores (exibido quando há ocorrências com piso informado no período) -->
        <section
          v-if="report.floorsBreakdown.length > 0"
          class="estab-report-card"
          aria-labelledby="estab-floors-rank-title"
        >
          <div class="estab-card-head-row">
            <h3 id="estab-floors-rank-title" class="estab-card-title">Por piso ou setor</h3>
            <span class="estab-card-count tabular-nums">{{ report.floorsBreakdown.length }} locais</span>
          </div>
          <p class="estab-card-sub">
            Ocorrências dentro do perímetro com piso informado no período selecionado.
          </p>

          <ul class="estab-floor-rank-list">
            <li v-for="row in report.floorsBreakdown" :key="row.piso" class="estab-floor-rank-item">
              <div class="estab-floor-rank-top">
                <span class="estab-floor-rank-name">
                  <PanelIcon name="building" :size="13" />
                  <span>{{ row.piso }}</span>
                </span>
                <strong class="estab-floor-rank-total tabular-nums">
                  {{ row.ocorrencias }} {{ row.ocorrencias === 1 ? 'ocorrência' : 'ocorrências' }}
                </strong>
              </div>
              <div class="estab-floor-bar-track" aria-hidden="true">
                <div
                  class="estab-floor-bar-fill"
                  :style="{ width: `${Math.max(8, Math.round((row.ocorrencias / maxFloorCount) * 100))}%` }"
                ></div>
              </div>
              <p class="estab-floor-rank-meta tabular-nums">
                {{ row.resolvidas }} resolvida{{ row.resolvidas === 1 ? '' : 's' }} ·
                {{ row.naoResolvidas }} não resolvida{{ row.naoResolvidas === 1 ? '' : 's' }}<template v-if="row.pendentesHoje > 0">
                  · {{ row.pendentesHoje }} pendente{{ row.pendentesHoje === 1 ? '' : 's' }} hoje
                </template>
              </p>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import type { ReportedIncident } from '~/types';
import {
  fetchEstablishmentByIdFromFirebase,
  fetchEstablishmentIncidentsFromFirebase,
  type PartnerEstablishment
} from '~/services/firebaseService';
import {
  buildEstablishmentReport,
  type EstablishmentReportGranularity,
  type EstablishmentReportBucket
} from '~/utils/multeiEstablishments';
import { buildCsv, downloadCsv } from '~/utils/multeiCsv';
import { useMulteiPanelShared } from '~/composables/useMulteiPanelShared';
import PanelIcon from './PanelIcon.vue';

type SeriesKey = 'ocorrencias' | 'resolvidas' | 'naoResolvidas' | 'foraPerimetro';

const SERIES_META: ReadonlyArray<{ key: SeriesKey; label: string; dashed?: boolean }> = [
  { key: 'ocorrencias', label: 'Ocorrências' },
  { key: 'resolvidas', label: 'Resolvidas' },
  { key: 'naoResolvidas', label: 'Não resolvidas' },
  { key: 'foraPerimetro', label: 'Fora do perímetro', dashed: true }
];

const CHART_W = 880;
const CHART_H = 236;
const PAD_L = 44;
const PAD_R = 24;
const PAD_T = 16;
const PAD_B = 36;
const PLOT_W = CHART_W - PAD_L - PAD_R;
const PLOT_H = CHART_H - PAD_T - PAD_B;

const props = defineProps<{
  active: boolean;
}>();

const { userProfile, announceSr } = useMulteiPanelShared();
const activeEstablishmentId = computed(() => String(userProfile.value?.estabelecimentoId || '').trim());

const establishment = ref<PartnerEstablishment | null>(null);
const incidents = ref<ReportedIncident[]>([]);
const hasLoadedOnce = ref(false);
const isLoading = ref(false);
const loadError = ref('');

const granularity = ref<EstablishmentReportGranularity>('month');
const selectedYear = ref<number>(new Date().getFullYear());
const activeBucketIndex = ref<number>(0);

const visibleSeries = reactive<Record<SeriesKey, boolean>>({
  ocorrencias: true,
  resolvidas: true,
  naoResolvidas: true,
  foraPerimetro: true
});

const toggleSeries = (key: SeriesKey) => {
  const next = !visibleSeries[key];
  const anyOtherOn = SERIES_META.some((s) => s.key !== key && visibleSeries[s.key]);
  if (!next && !anyOtherOn) return;
  visibleSeries[key] = next;
};

const report = computed(() =>
  buildEstablishmentReport(incidents.value, {
    granularity: granularity.value,
    year: selectedYear.value
  })
);

// Sincroniza ano selecionado e seleciona o período mais recente com dados quando muda a granularidade/ano
watch(
  () => [report.value.granularity, report.value.selectedYear, report.value.buckets.length] as const,
  () => {
    if (selectedYear.value !== report.value.selectedYear) {
      selectedYear.value = report.value.selectedYear;
    }
    const buckets = report.value.buckets;
    let latestWithData = buckets.length - 1;
    for (let i = buckets.length - 1; i >= 0; i--) {
      if ((buckets[i]?.ocorrencias || 0) > 0) {
        latestWithData = i;
        break;
      }
    }
    activeBucketIndex.value = Math.max(0, latestWithData);
  },
  { immediate: true }
);

const activeBucket = computed<EstablishmentReportBucket | null>(
  () => report.value.buckets[activeBucketIndex.value] ?? report.value.buckets[0] ?? null
);

const outOfScopePct = computed(() => {
  const total = report.value.totals.ocorrencias;
  if (total <= 0) return 0;
  return Math.round((report.value.totals.foraPerimetro / total) * 100);
});

const avgResponseLabel = computed(() => {
  const mins = report.value.totals.avgResponseMinutes;
  if (mins === null) return '';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
});

const maxFloorCount = computed(() =>
  Math.max(1, ...report.value.floorsBreakdown.map((r) => r.ocorrencias))
);

// Escala inteira limpa para o eixo Y do gráfico de linha
const yMax = computed(() => {
  let maxVal = 0;
  for (const b of report.value.buckets) {
    if (visibleSeries.ocorrencias) maxVal = Math.max(maxVal, b.ocorrencias);
    if (visibleSeries.resolvidas) maxVal = Math.max(maxVal, b.resolvidas);
    if (visibleSeries.naoResolvidas) maxVal = Math.max(maxVal, b.naoResolvidas);
    if (visibleSeries.foraPerimetro) maxVal = Math.max(maxVal, b.foraPerimetro);
  }
  if (maxVal <= 4) return 4;
  if (maxVal <= 8) return 8;
  const step = maxVal <= 20 ? 5 : maxVal <= 60 ? 10 : Math.ceil(maxVal / 4 / 10) * 10;
  return Math.ceil(maxVal / step) * step;
});

const yTicks = computed(() => {
  const max = yMax.value;
  const steps = 4;
  const rawStep = Math.max(1, Math.ceil(max / steps));
  const top = rawStep * steps;
  const out: Array<{ value: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const val = i * rawStep;
    const y = PAD_T + PLOT_H - (val / top) * PLOT_H;
    out.push({ value: val, y });
  }
  return out;
});

const chartTopValue = computed(() => {
  const last = yTicks.value[yTicks.value.length - 1];
  return last ? Math.max(1, last.value) : 4;
});

const chartPointsMeta = computed(() => {
  const buckets = report.value.buckets;
  const count = buckets.length;
  if (count === 0) return [];
  const stepX = count === 1 ? 0 : PLOT_W / (count - 1);
  return buckets.map((bucket, idx) => ({
    bucket,
    x: count === 1 ? PAD_L + PLOT_W / 2 : PAD_L + idx * stepX
  }));
});

const toY = (val: number) => PAD_T + PLOT_H - (Math.max(0, val) / chartTopValue.value) * PLOT_H;

const activeSeriesPaths = computed(() => {
  const meta = chartPointsMeta.value;
  return SERIES_META.filter((s) => visibleSeries[s.key]).map((s) => {
    const points = meta.map((m) => ({
      x: m.x,
      y: toY(m.bucket[s.key])
    }));
    const pathD =
      points.length >= 2
        ? points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
        : '';
    return {
      ...s,
      points,
      pathD
    };
  });
});

const chartHitColumns = computed(() => {
  const meta = chartPointsMeta.value;
  if (meta.length === 0) return [];
  const colW = meta.length === 1 ? Math.min(120, PLOT_W) : PLOT_W / (meta.length - 1);
  return meta.map((m) => ({
    bucket: m.bucket,
    x: Math.max(PAD_L - 8, m.x - colW / 2),
    width: Math.min(colW, PLOT_W + 16)
  }));
});

const activeColumnHighlight = computed(() => {
  const meta = chartPointsMeta.value[activeBucketIndex.value];
  if (!meta) return null;
  const bandW = chartPointsMeta.value.length <= 4 ? 56 : 38;
  return {
    x: meta.x - bandW / 2,
    width: bandW
  };
});

const chartAriaLabel = computed(() => {
  const periodTitle =
    granularity.value === 'month' ? `mensal de ${report.value.selectedYear}` : 'anual';
  const t = report.value.totals;
  return `Gráfico de linha ${periodTitle}: ${t.ocorrencias} ocorrências, ${t.resolvidas} resolvidas, ${t.naoResolvidas} não resolvidas e ${t.foraPerimetro} fora do perímetro.`;
});

const handleExportCsv = () => {
  const estabName = establishment.value?.nome || userProfile.value?.estabelecimentoNome || 'estabelecimento';
  const periodTag = granularity.value === 'month' ? String(report.value.selectedYear) : 'por_ano';
  const csv = buildCsv(report.value.buckets, [
    { header: granularity.value === 'month' ? 'Mês' : 'Ano', key: 'label' },
    { header: 'Ocorrências', key: 'ocorrencias' },
    { header: 'No perímetro', key: 'noPerimetro' },
    { header: 'Resolvidas', key: 'resolvidas' },
    { header: 'Não resolvidas', key: 'naoResolvidas' },
    { header: 'Pendentes hoje', key: 'pendentesHoje' },
    { header: 'Fora do perímetro', key: 'foraPerimetro' },
    {
      header: 'Taxa de atuação (%)',
      value: (row) => (row.taxaResolucaoPct !== null ? `${row.taxaResolucaoPct}%` : '—')
    }
  ]);
  downloadCsv(`relatorio-${estabName}-${periodTag}.csv`, csv);
  announceSr('Relatório CSV exportado.');
};

const loadData = async (opts?: { silent?: boolean }) => {
  const estId = activeEstablishmentId.value;
  if (!estId) return;
  if (!opts?.silent) isLoading.value = true;
  loadError.value = '';
  try {
    const [est, list] = await Promise.all([
      fetchEstablishmentByIdFromFirebase(estId),
      fetchEstablishmentIncidentsFromFirebase(estId)
    ]);
    establishment.value = est;
    incidents.value = list;
    hasLoadedOnce.value = true;
  } catch {
    if (!opts?.silent) {
      loadError.value = 'Não foi possível carregar os dados do relatório. Tente novamente.';
    }
  } finally {
    if (!opts?.silent) isLoading.value = false;
  }
};

let silentTimer: ReturnType<typeof setTimeout> | null = null;
const scheduleSilentRefresh = () => {
  if (silentTimer) clearTimeout(silentTimer);
  silentTimer = setTimeout(() => {
    silentTimer = null;
    if (hasLoadedOnce.value || props.active) {
      void loadData({ silent: true });
    }
  }, 350);
};

const ensureLoaded = async () => {
  if (!hasLoadedOnce.value) {
    await loadData();
  }
};

const resetState = () => {
  establishment.value = null;
  incidents.value = [];
  hasLoadedOnce.value = false;
  loadError.value = '';
  granularity.value = 'month';
};

onMounted(() => {
  if (props.active && activeEstablishmentId.value) {
    void loadData();
  }
});

onBeforeUnmount(() => {
  if (silentTimer) clearTimeout(silentTimer);
});

defineExpose({
  ensureLoaded,
  refresh: loadData,
  scheduleSilentRefresh,
  resetState
});
</script>

<style scoped>
.estab-report-section {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.estab-report-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.estab-report-header-copy {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.estab-report-title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 800;
  line-height: 1.25;
  color: var(--pp-text-primary);
}

.estab-report-subtitle {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
}

.estab-report-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.estab-report-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
  min-height: 40px;
  padding: 0 0.95rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.estab-report-btn:hover:not(:disabled) {
  background: var(--pp-surface-alt);
  border-color: var(--pp-accent-ink);
}

.estab-report-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.estab-granularity-switch {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
}

.estab-gran-btn {
  min-height: 36px;
  padding: 0 0.9rem;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--pp-text-secondary);
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.estab-gran-btn.is-active {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.estab-year-select-wrap {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0 0.75rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
}

.estab-year-select {
  border: 0;
  background: transparent;
  color: var(--pp-text-primary);
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  padding: 0.25rem 0.15rem;
}

.estab-year-select:focus-visible {
  outline: 2px solid var(--pp-accent);
  outline-offset: 2px;
  border-radius: 6px;
}

/* 4 KPIs consolidados (plano, nível único) */
.estab-report-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.85rem;
  margin: 0;
}

.estab-report-kpi {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.95rem 1.05rem;
  border-radius: 14px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  margin: 0;
}

.estab-report-kpi.is-total {
  border-color: var(--pp-accent-ink);
  background: var(--pp-selected-bg);
}

.estab-report-kpi-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.estab-report-kpi-value {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 800;
  line-height: 1.15;
  color: var(--pp-text-primary);
}

.estab-report-kpi.is-total .estab-report-kpi-value {
  color: var(--pp-accent-ink);
}

.estab-report-kpi.is-resolved .estab-report-kpi-value {
  color: var(--pp-green-text);
}

.estab-report-kpi.is-unresolved .estab-report-kpi-value {
  color: var(--pp-red-text);
}

.estab-report-kpi.is-out .estab-report-kpi-value {
  color: #395780;
}

:global(.painel-page.theme-dark .estab-report-kpi.is-out .estab-report-kpi-value),
:global([data-theme="dark"] .painel-page .estab-report-kpi.is-out .estab-report-kpi-value) {
  color: #d0e4ff;
}

.estab-report-kpi-pct {
  font-size: 0.92rem;
  font-weight: 700;
}

.estab-report-kpi-sub {
  margin: 0;
  font-size: 0.77rem;
  color: var(--pp-text-secondary);
  line-height: 1.35;
}

/* Cartões do relatório */
.estab-report-card {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.15rem 1.25rem;
  border-radius: 16px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  min-width: 0;
}

.estab-chart-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.estab-card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.estab-card-title {
  margin: 0;
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.estab-card-sub {
  margin: 0.2rem 0 0;
  font-size: 0.82rem;
  color: var(--pp-text-secondary);
  line-height: 1.4;
}

.estab-card-count {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--pp-text-secondary);
  padding: 0.18rem 0.55rem;
  border-radius: 9999px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
}

/* Legenda interativa */
.estab-chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.estab-legend-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  min-height: 36px;
  padding: 0.25rem 0.72rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.15s ease, border-color 0.15s ease;
}

.estab-legend-chip.is-off {
  opacity: 0.45;
  text-decoration: line-through;
}

.estab-legend-swatch {
  width: 18px;
  height: 3px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.estab-legend-swatch.is-ocorrencias {
  background: #86007d;
}

.estab-legend-swatch.is-resolvidas {
  background: #15803d;
}

.estab-legend-swatch.is-naoResolvidas {
  background: #b91c1c;
}

.estab-legend-swatch.is-foraPerimetro {
  background: repeating-linear-gradient(
    90deg,
    #395780 0 6px,
    transparent 6px 10px
  );
}

:global(.painel-page.theme-dark .estab-legend-swatch.is-ocorrencias),
:global([data-theme="dark"] .painel-page .estab-legend-swatch.is-ocorrencias) {
  background: #f687d4;
}

:global(.painel-page.theme-dark .estab-legend-swatch.is-resolvidas),
:global([data-theme="dark"] .painel-page .estab-legend-swatch.is-resolvidas) {
  background: #86efac;
}

:global(.painel-page.theme-dark .estab-legend-swatch.is-naoResolvidas),
:global([data-theme="dark"] .painel-page .estab-legend-swatch.is-naoResolvidas) {
  background: #fca5a5;
}

:global(.painel-page.theme-dark .estab-legend-swatch.is-foraPerimetro),
:global([data-theme="dark"] .painel-page .estab-legend-swatch.is-foraPerimetro) {
  background: repeating-linear-gradient(
    90deg,
    #d0e4ff 0 6px,
    transparent 6px 10px
  );
}

/* Faixa do ponto selecionado */
.estab-focus-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  padding: 0.65rem 0.9rem;
  border-radius: 12px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
}

.estab-focus-period {
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--pp-text-primary);
}

.estab-focus-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.9rem;
  font-size: 0.82rem;
  color: var(--pp-text-secondary);
}

.estab-focus-metric strong {
  font-weight: 800;
}

.estab-focus-metric.is-ocorrencias strong {
  color: var(--pp-accent-ink);
}

.estab-focus-metric.is-resolvidas strong {
  color: var(--pp-green-text);
}

.estab-focus-metric.is-naoResolvidas strong {
  color: var(--pp-red-text);
}

.estab-focus-metric.is-foraPerimetro strong {
  color: #395780;
}

:global(.painel-page.theme-dark .estab-focus-metric.is-foraPerimetro strong),
:global([data-theme="dark"] .painel-page .estab-focus-metric.is-foraPerimetro strong) {
  color: #d0e4ff;
}

/* Palco do SVG */
.estab-chart-stage {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.estab-line-svg {
  display: block;
  width: 100%;
  min-width: 520px;
  max-height: 310px;
  height: auto;
}

.chart-gridline {
  stroke: var(--pp-border);
  stroke-width: 1;
  stroke-dasharray: 3 4;
}

.chart-gridline.is-zero {
  stroke-dasharray: none;
  stroke: var(--pp-border-strong);
}

.chart-axis-text {
  font-size: 12px;
  font-weight: 600;
  fill: var(--pp-text-secondary);
  font-family: inherit;
}

.chart-axis-text.is-active {
  fill: var(--pp-accent-ink);
  font-weight: 800;
}

.chart-active-band {
  fill: var(--pp-selected-bg);
}

.chart-line {
  stroke-width: 2.6;
}

.chart-line.is-dashed {
  stroke-dasharray: 6 4;
  stroke-width: 2.2;
}

.chart-line.is-ocorrencias {
  stroke: #86007d;
}

.chart-line.is-resolvidas {
  stroke: #15803d;
}

.chart-line.is-naoResolvidas {
  stroke: #b91c1c;
}

.chart-line.is-foraPerimetro {
  stroke: #395780;
}

.chart-dot {
  stroke: var(--pp-surface);
  stroke-width: 2;
  transition: r 0.14s ease;
}

.chart-dot.is-ocorrencias {
  fill: #86007d;
}

.chart-dot.is-resolvidas {
  fill: #15803d;
}

.chart-dot.is-naoResolvidas {
  fill: #b91c1c;
}

.chart-dot.is-foraPerimetro {
  fill: #395780;
}

:global(.painel-page.theme-dark .chart-line.is-ocorrencias),
:global([data-theme="dark"] .painel-page .chart-line.is-ocorrencias) {
  stroke: #f687d4;
}

:global(.painel-page.theme-dark .chart-dot.is-ocorrencias),
:global([data-theme="dark"] .painel-page .chart-dot.is-ocorrencias) {
  fill: #f687d4;
}

:global(.painel-page.theme-dark .chart-line.is-resolvidas),
:global([data-theme="dark"] .painel-page .chart-line.is-resolvidas) {
  stroke: #86efac;
}

:global(.painel-page.theme-dark .chart-dot.is-resolvidas),
:global([data-theme="dark"] .painel-page .chart-dot.is-resolvidas) {
  fill: #86efac;
}

:global(.painel-page.theme-dark .chart-line.is-naoResolvidas),
:global([data-theme="dark"] .painel-page .chart-line.is-naoResolvidas) {
  stroke: #fca5a5;
}

:global(.painel-page.theme-dark .chart-dot.is-naoResolvidas),
:global([data-theme="dark"] .painel-page .chart-dot.is-naoResolvidas) {
  fill: #fca5a5;
}

:global(.painel-page.theme-dark .chart-line.is-foraPerimetro),
:global([data-theme="dark"] .painel-page .chart-line.is-foraPerimetro) {
  stroke: #d0e4ff;
}

:global(.painel-page.theme-dark .chart-dot.is-foraPerimetro),
:global([data-theme="dark"] .painel-page .chart-dot.is-foraPerimetro) {
  fill: #d0e4ff;
}

.chart-hit-col {
  cursor: pointer;
}

.chart-hit-col:focus-visible {
  outline: 2px solid var(--pp-accent);
  outline-offset: -2px;
}

/* Grade inferior: tabela + pisos */
.estab-report-bottom-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.15rem;
  align-items: start;
}

.estab-report-bottom-grid.has-floors {
  grid-template-columns: minmax(0, 1.65fr) minmax(260px, 1fr);
}

.estab-table-scroll {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.estab-report-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.estab-report-table th,
.estab-report-table td {
  padding: 0.62rem 0.7rem;
  border-bottom: 1px solid var(--pp-border);
  text-align: left;
  color: var(--pp-text-primary);
  white-space: nowrap;
}

.estab-report-table thead th {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--pp-text-secondary);
  background: var(--pp-surface-alt);
}

.estab-report-table .num-col {
  text-align: right;
}

.estab-report-table tbody tr {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.estab-report-table tbody tr:hover {
  background: var(--pp-surface-alt);
}

.estab-report-table tbody tr.is-selected-row {
  background: var(--pp-selected-bg);
}

.estab-report-table tbody tr.is-empty-row {
  opacity: 0.65;
}

.estab-report-table tfoot th,
.estab-report-table tfoot td {
  border-top: 1.5px solid var(--pp-border-strong);
  border-bottom: 0;
  background: var(--pp-surface-alt);
}

.period-cell {
  font-weight: 700;
}

.is-resolved-cell {
  color: var(--pp-green-text);
  font-weight: 600;
}

.is-unresolved-cell {
  color: var(--pp-red-text);
  font-weight: 600;
}

.is-out-cell {
  color: #395780;
  font-weight: 600;
}

:global(.painel-page.theme-dark .is-out-cell),
:global([data-theme="dark"] .painel-page .is-out-cell) {
  color: #d0e4ff;
}

/* Ranking por piso */
.estab-floor-rank-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.estab-floor-rank-item {
  display: flex;
  flex-direction: column;
  gap: 0.32rem;
}

.estab-floor-rank-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.estab-floor-rank-name {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.estab-floor-rank-total {
  font-size: 0.82rem;
  color: var(--pp-accent-ink);
}

.estab-floor-bar-track {
  height: 8px;
  border-radius: 9999px;
  background: var(--pp-surface-alt);
  overflow: hidden;
}

.estab-floor-bar-fill {
  height: 100%;
  border-radius: 9999px;
  background: var(--pp-accent);
}

.estab-floor-rank-meta {
  margin: 0;
  font-size: 0.76rem;
  color: var(--pp-text-secondary);
}

.estab-report-skeleton {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

@media (max-width: 1040px) {
  .estab-report-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .estab-report-bottom-grid.has-floors {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .estab-report-card {
    padding: 0.95rem 0.9rem;
  }

  .estab-report-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.65rem;
  }

  .estab-report-kpi {
    padding: 0.8rem 0.85rem;
  }

  .estab-report-kpi-value {
    font-size: 1.35rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .estab-gran-btn,
  .estab-legend-chip,
  .chart-dot,
  .estab-report-table tbody tr {
    transition: none;
  }
}
</style>
