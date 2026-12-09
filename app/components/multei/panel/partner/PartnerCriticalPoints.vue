<template>
  <section class="critical-points" aria-labelledby="critical-points-heading">
    <div class="cp-header">
      <div>
        <h3 id="critical-points-heading" ref="headingRef" class="cp-title" tabindex="-1">
          Pontos críticos
        </h3>
        <p class="cp-subtitle">
          Onde e quando há mais ocorrências, para orientar a fiscalização. Escolha um ponto para filtrar a lista.
        </p>
      </div>
      <button
        type="button"
        class="btn-refresh-list"
        :disabled="points.length === 0"
        @click="exportRanking"
      >
        <PanelIcon name="download" :size="15" />
        <span>Exportar ranking (CSV)</span>
      </button>
    </div>

    <!-- F16: controle de tipo centralizado no filtro "Tipo de ocorrência" acima (sem seletor duplicado) -->
    <div class="cp-controls">
      <div class="cp-control" role="group" aria-labelledby="cp-groupby-label">
        <span id="cp-groupby-label" class="field-label">Agrupar por</span>
        <div class="cp-segmented">
          <button
            type="button"
            class="cp-seg-btn"
            :class="{ 'is-active': groupBy === 'rua' }"
            :aria-pressed="groupBy === 'rua'"
            @click="groupBy = 'rua'"
          >
            Rua
          </button>
          <button
            type="button"
            class="cp-seg-btn"
            :class="{ 'is-active': groupBy === 'bairro' }"
            :aria-pressed="groupBy === 'bairro'"
            @click="groupBy = 'bairro'"
          >
            Bairro
          </button>
        </div>
      </div>

      <p class="cp-active-type-note">
        <PanelIcon name="info" :size="15" />
        <span>
          Exibindo: <strong>{{ activeNaturezaLabel }}</strong>. Para alterar, use o filtro “Tipo de ocorrência” acima (para fiscalização de vagas, prefira Infração de trânsito).
        </span>
      </p>
    </div>

    <p v-if="points.length === 0" class="cp-empty">
      Não há ocorrências com endereço informado para os filtros escolhidos.
    </p>

    <template v-else>
      <!-- Mapa de calor por bairro com rótulos clicáveis e alternador Todas / Só abertas -->
      <PartnerNeighborhoodHeatmap
        :incidents="incidents"
        :natureza="activeNatureza"
        @select-neighborhood="emit('select-point', { groupBy: 'bairro', key: $event.key, label: $event.label, natureza: activeNatureza, abertas: $event.abertas })"
      />

      <h4 class="cp-section-title">
        <template v-if="groupBy === 'rua'">Ruas com mais ocorrências</template>
        <template v-else>Bairros com mais ocorrências</template>
      </h4>
      <div
        class="cp-ranking-scroll"
        :class="{ 'is-scrollable': points.length > VISIBLE_ROWS }"
        :style="rankingMaxHeight ? { maxHeight: `${rankingMaxHeight}px` } : undefined"
        :tabindex="points.length > VISIBLE_ROWS ? 0 : undefined"
        :role="points.length > VISIBLE_ROWS ? 'region' : undefined"
        :aria-label="points.length > VISIBLE_ROWS ? `Ranking com ${points.length} posições (role para ver todas)` : undefined"
      >
        <ol ref="rankingListRef" class="cp-ranking">
          <li v-for="(point, index) in points" :key="point.key" class="cp-rank-item">
            <button
              type="button"
              class="cp-rank-btn"
              :aria-describedby="`cp-rank-meta-${index}`"
              @click="emit('select-point', { groupBy, key: point.key, label: point.label, natureza: activeNatureza, abertas: point.abertas })"
            >
              <span class="cp-rank-pos tabular-nums" aria-hidden="true">{{ index + 1 }}</span>
              <span class="cp-rank-body">
                <span class="cp-rank-label">
                  <span class="sr-only">{{ index + 1 }}º lugar: </span>{{ point.label }}
                  <span v-if="groupBy === 'rua' && point.bairro" class="cp-rank-bairro">· {{ point.bairro }}</span>
                </span>
                <span class="cp-rank-bar-track" aria-hidden="true">
                  <span class="cp-rank-bar" :style="{ width: `${barWidth(point.count, maxPointCount)}%` }"></span>
                </span>
                <span :id="`cp-rank-meta-${index}`" class="cp-rank-meta tabular-nums">
                  {{ point.count }} {{ point.count === 1 ? 'ocorrência' : 'ocorrências' }}
                  ({{ point.abertas }} {{ point.abertas === 1 ? 'aberta' : 'abertas' }})
                  <template v-if="point.lastAt"> · última em {{ formatDate(point.lastAt) }}</template>
                </span>
              </span>
            </button>
          </li>
        </ol>
      </div>
      <p v-if="points.length > VISIBLE_ROWS" class="cp-scroll-hint tabular-nums">
        Mostrando 5 por vez de {{ points.length }}. Role a lista para ver as demais.
      </p>

      <div class="cp-time-grid">
        <!-- Distribuição por hora (F60 destaque de pico + dica de rolagem, F69 empates) -->
        <div class="cp-chart-box">
          <h4 class="cp-section-title">Ocorrências por hora do dia</h4>
          <p v-if="peakHours.length > 0" class="cp-peak tabular-nums">
            {{ peakHours.length === 1 ? 'Horário com mais ocorrências:' : 'Horários empatados no pico:' }}
            <strong>{{ peakHoursLabel }}</strong>
            ({{ maxHour }})
          </p>
          <div class="cp-hour-scroll-wrap">
            <div class="cp-hour-chart" aria-hidden="true">
              <div
                v-for="(value, hour) in distribution.byHour"
                :key="hour"
                class="cp-hour-col"
                :class="{ 'is-peak': maxHour > 0 && value === maxHour }"
              >
                <span class="cp-col-value tabular-nums">{{ value }}</span>
                <span class="cp-col-track">
                  <span
                    class="cp-col-bar"
                    :class="{ 'is-peak': maxHour > 0 && value === maxHour }"
                    :style="{ height: `${barWidth(value, maxHour)}%` }"
                  ></span>
                </span>
                <span class="cp-col-label tabular-nums">{{ hour }}h</span>
              </div>
            </div>
          </div>
          <p class="cp-swipe-hint">Deslize horizontalmente para visualizar todas as 24 horas.</p>
          <table class="sr-only">
            <caption>Ocorrências por hora do dia</caption>
            <thead>
              <tr>
                <th scope="col">Hora</th>
                <th scope="col">Ocorrências</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(value, hour) in distribution.byHour" :key="hour">
                <th scope="row">{{ hour }}h às {{ (hour + 1) % 24 }}h</th>
                <td>{{ value }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Distribuição por dia da semana (F60 destaque de pico, F69 empates) -->
        <div class="cp-chart-box">
          <h4 class="cp-section-title">Ocorrências por dia da semana</h4>
          <p v-if="peakWeekdays.length > 0" class="cp-peak tabular-nums">
            {{ peakWeekdays.length === 1 ? 'Dia com mais ocorrências:' : 'Dias empatados no pico:' }}
            <strong>{{ peakWeekdaysLabel }}</strong>
            ({{ maxWeekday }})
          </p>
          <ul class="cp-weekday-chart" aria-hidden="true">
            <li
              v-for="(value, day) in distribution.byWeekday"
              :key="day"
              class="cp-weekday-row"
              :class="{ 'is-peak': maxWeekday > 0 && value === maxWeekday }"
            >
              <span class="cp-weekday-label">{{ WEEKDAY_SHORT[day] }}</span>
              <span class="cp-rank-bar-track">
                <span
                  class="cp-rank-bar"
                  :class="{ 'is-peak': maxWeekday > 0 && value === maxWeekday }"
                  :style="{ width: `${barWidth(value, maxWeekday)}%` }"
                ></span>
              </span>
              <span class="cp-weekday-value tabular-nums">{{ value }}</span>
            </li>
          </ul>
          <table class="sr-only">
            <caption>Ocorrências por dia da semana</caption>
            <thead>
              <tr>
                <th scope="col">Dia</th>
                <th scope="col">Ocorrências</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(value, day) in distribution.byWeekday" :key="day">
                <th scope="row">{{ WEEKDAY_NAMES[day] }}</th>
                <td>{{ value }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import type { ReportedIncident } from '~/types';
import {
  computeCriticalPoints,
  computeTimeDistribution,
  type CriticalPoint,
  type CriticalPointGroupBy,
  type CriticalPointNatureza
} from '~/utils/multeiCriticalPoints';
import { buildCsv, downloadCsv, type CsvColumn } from '~/utils/multeiCsv';
import PanelIcon from '../PanelIcon.vue';
import PartnerNeighborhoodHeatmap from './PartnerNeighborhoodHeatmap.vue';

interface CriticalPointSelection {
  groupBy: CriticalPointGroupBy;
  key: string;
  label: string;
  natureza: CriticalPointNatureza;
  abertas: number;
}

const props = defineProps<{
  incidents: ReportedIncident[];
  natureza?: CriticalPointNatureza;
  fileLabel?: string;
}>();

const emit = defineEmits<{
  (e: 'select-point', payload: CriticalPointSelection): void;
  (e: 'exported', count: number): void;
}>();

const VISIBLE_ROWS = 5;
const WEEKDAY_NAMES = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado'
];
const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const groupBy = ref<CriticalPointGroupBy>('rua');
const activeNatureza = computed<CriticalPointNatureza>(() => props.natureza ?? '');
const activeNaturezaLabel = computed(() =>
  activeNatureza.value === 'transito'
    ? 'Infração de trânsito'
    : activeNatureza.value === 'urbana'
      ? 'Mobilidade urbana'
      : 'Todos os tipos'
);

const headingRef = ref<HTMLElement | null>(null);
const rankingListRef = ref<HTMLElement | null>(null);
const rankingMaxHeight = ref<number | null>(null);

const points = computed<CriticalPoint[]>(() =>
  computeCriticalPoints(props.incidents, { groupBy: groupBy.value, natureza: activeNatureza.value, top: 0 })
);

let rankingResizeObserver: ResizeObserver | null = null;

const measureRankingHeight = () => {
  const list = rankingListRef.value;
  if (!list) return;
  if (!rankingResizeObserver && typeof ResizeObserver !== 'undefined') {
    rankingResizeObserver = new ResizeObserver(() => measureRankingHeight());
    rankingResizeObserver.observe(list);
  }
  const items = list.children;
  if (items.length <= VISIBLE_ROWS) {
    rankingMaxHeight.value = null;
    return;
  }
  const last = items[VISIBLE_ROWS - 1] as HTMLElement;
  const listTop = list.getBoundingClientRect().top;
  const bottom = last.getBoundingClientRect().bottom;
  rankingMaxHeight.value = Math.ceil(bottom - listTop) + 4;
};

watch(points, () => {
  nextTick(measureRankingHeight);
});

onMounted(() => {
  nextTick(measureRankingHeight);
});

onBeforeUnmount(() => {
  rankingResizeObserver?.disconnect();
  rankingResizeObserver = null;
});

const maxPointCount = computed(() => points.value.reduce((m, p) => Math.max(m, p.count), 0));

const distribution = computed(() =>
  computeTimeDistribution(props.incidents, { natureza: activeNatureza.value })
);

const maxHour = computed(() => Math.max(0, ...distribution.value.byHour));
const maxWeekday = computed(() => Math.max(0, ...distribution.value.byWeekday));

// F69: lista todos os horários/dias empatados no valor máximo
const indicesOfMax = (list: number[]): number[] => {
  const bestValue = Math.max(0, ...list);
  if (bestValue <= 0) return [];
  const winners: number[] = [];
  list.forEach((v, i) => {
    if (v === bestValue) winners.push(i);
  });
  return winners;
};

const formatPortugueseList = (items: string[]): string => {
  if (items.length <= 1) return items[0] || '';
  if (items.length === 2) return `${items[0]} e ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
};

const peakHours = computed(() => indicesOfMax(distribution.value.byHour));
const peakWeekdays = computed(() => indicesOfMax(distribution.value.byWeekday));

const peakHoursLabel = computed(() =>
  formatPortugueseList(peakHours.value.map((h) => `${h}h às ${(h + 1) % 24}h`))
);

const peakWeekdaysLabel = computed(() =>
  formatPortugueseList(peakWeekdays.value.map((d) => WEEKDAY_NAMES[d] || ''))
);

const barWidth = (value: number, max: number) => {
  if (!max || value <= 0) return 0;
  return Math.max(4, Math.round((value / max) * 100));
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const todayStamp = () => {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const buildMapLink = (lat: number, lng: number) => {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || typeof window === 'undefined') return '';
  return `${window.location.origin}/multei?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`;
};

const exportRanking = () => {
  if (points.value.length === 0) return;
  const columns: CsvColumn<CriticalPoint>[] = [
    { header: 'posição', value: (_row, i) => i + 1 },
    { header: groupBy.value === 'rua' ? 'rua' : 'bairro', key: 'label' },
    ...(groupBy.value === 'rua' ? [{ header: 'bairro', key: 'bairro' } as CsvColumn<CriticalPoint>] : []),
    { header: 'tipo', value: () => activeNaturezaLabel.value },
    { header: 'total', key: 'count' },
    { header: 'abertas', key: 'abertas' },
    { header: 'última ocorrência', value: (row) => formatDate(row.lastAt) },
    { header: 'latitude', value: (row) => (Number.isFinite(row.latitude) ? Number(row.latitude.toFixed(6)) : '') },
    { header: 'longitude', value: (row) => (Number.isFinite(row.longitude) ? Number(row.longitude.toFixed(6)) : '') },
    { header: 'link para o mapa', value: (row) => buildMapLink(row.latitude, row.longitude) }
  ];
  const csv = buildCsv(points.value, columns);
  const label = String(props.fileLabel || 'todas').trim() || 'todas';
  downloadCsv(`multei-pontos-criticos-${groupBy.value}-${label}-${todayStamp()}.csv`, csv);
  emit('exported', points.value.length);
};

const focusHeading = () => headingRef.value?.focus();

defineExpose({ focusHeading });
</script>

<style scoped>
.critical-points {
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 18px;
  padding: 1.25rem 1.4rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.cp-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.cp-title {
  font-size: 1.125rem;
  font-weight: 700;
  margin: 0 0 0.25rem;
  color: var(--pp-text-primary);
}

.cp-subtitle,
.cp-empty,
.cp-peak {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
}

.cp-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem 1.25rem;
  align-items: center;
}

.cp-control {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.cp-active-type-note {
  margin: 0;
  flex: 1 1 280px;
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  padding: 0.6rem 0.85rem;
  border-radius: 10px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  font-size: 0.82rem;
  line-height: 1.4;
  color: var(--pp-text-secondary);
}

.cp-segmented {
  display: inline-flex;
  border: 1.5px solid var(--pp-border-strong);
  border-radius: var(--pp-btn-radius);
  overflow: hidden;
  width: fit-content;
}

.cp-seg-btn {
  min-height: 40px;
  padding: 0.45rem 1rem;
  border: none;
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-weight: 600;
  font-size: 0.86rem;
  cursor: pointer;
}

/* F27: outline interno para não ser cortado por overflow: hidden */
.cp-seg-btn:focus-visible {
  outline: 2.5px solid var(--pp-accent);
  outline-offset: -3px;
  position: relative;
  z-index: 1;
}

.cp-seg-btn.is-active {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.cp-section-title {
  font-size: 0.96rem;
  font-weight: 700;
  margin: 0;
  color: var(--pp-text-primary);
}

.cp-ranking-scroll.is-scrollable {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 0.35rem;
  border-radius: 12px;
}

.cp-scroll-hint {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: var(--pp-text-secondary);
}

.cp-ranking {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.cp-rank-btn {
  width: 100%;
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  text-align: left;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  border-radius: 12px;
  padding: 0.7rem 0.9rem;
  cursor: pointer;
  color: var(--pp-text-primary);
}

.cp-rank-btn:hover {
  border-color: var(--pp-selected-border);
  background: var(--pp-selected-bg);
}

.cp-rank-pos {
  flex: 0 0 auto;
  min-width: 1.85rem;
  height: 1.85rem;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font-weight: 700;
  font-size: 0.82rem;
}

.cp-rank-body {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
  min-width: 0;
}

.cp-rank-label {
  font-weight: 600;
  font-size: 0.92rem;
  overflow-wrap: anywhere;
}

.cp-rank-bairro {
  font-weight: 500;
  color: var(--pp-text-secondary);
  margin-left: 0.25rem;
}

.cp-rank-meta {
  font-size: 0.8rem;
  color: var(--pp-text-secondary);
}

.cp-rank-bar-track {
  display: block;
  flex: 1 1 auto;
  height: 10px;
  border-radius: 9999px;
  background: var(--pp-border);
  overflow: hidden;
}

.cp-rank-bar {
  display: block;
  height: 100%;
  border-radius: 9999px;
  background: var(--pp-text-secondary);
}

.cp-rank-item .cp-rank-bar,
.cp-rank-bar.is-peak {
  background: var(--pp-accent);
}

.cp-time-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 1.15rem;
}

.cp-chart-box {
  position: relative;
  border: 1px solid var(--pp-border);
  border-radius: 14px;
  padding: 0.95rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  min-width: 0;
}

.cp-hour-scroll-wrap {
  position: relative;
  min-width: 0;
  max-width: 100%;
}

.cp-hour-chart {
  display: grid;
  grid-template-columns: repeat(24, minmax(26px, 1fr));
  gap: 3px;
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 0.35rem;
  max-width: 100%;
}

.cp-swipe-hint {
  display: none;
  margin: 0;
  font-size: 0.75rem;
  color: var(--pp-text-secondary);
}

.cp-hour-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
}

/* F73: piso mínimo 0.75rem (12px) */
.cp-col-value,
.cp-col-label {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--pp-text-secondary);
}

.cp-hour-col.is-peak .cp-col-value,
.cp-hour-col.is-peak .cp-col-label {
  color: var(--pp-accent-ink);
  font-weight: 700;
}

.cp-col-track {
  height: 110px;
  width: 100%;
  display: flex;
  align-items: flex-end;
  background: var(--pp-surface-alt);
  border-radius: 6px;
  overflow: hidden;
}

.cp-col-bar {
  display: block;
  width: 100%;
  background: var(--pp-border-strong);
  border-radius: 6px 6px 0 0;
}

.cp-col-bar.is-peak {
  background: var(--pp-accent);
}

.cp-weekday-chart {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.cp-weekday-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.cp-weekday-label {
  width: 2.6rem;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.cp-weekday-value {
  min-width: 2rem;
  text-align: right;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.cp-weekday-row.is-peak .cp-weekday-label,
.cp-weekday-row.is-peak .cp-weekday-value {
  color: var(--pp-accent-ink);
  font-weight: 700;
}

@media (max-width: 1180px) {
  .cp-swipe-hint {
    display: block;
  }
}

@media (max-width: 960px) {
  .critical-points {
    padding: 1rem;
    min-width: 0;
    max-width: 100%;
  }

  .cp-time-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
