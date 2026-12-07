<template>
  <section class="heatmap-section" aria-labelledby="cp-heatmap-heading">
    <div class="hm-header">
      <div class="hm-header-copy">
        <h4 id="cp-heatmap-heading" class="hm-title">
          <PanelIcon name="map" :size="16" />
          <span>Mapa de calor por bairro</span>
        </h4>
        <p class="hm-subtitle">
          Concentração estimada a partir das coordenadas agrupadas por bairro. Clique em um bairro para filtrar a lista de ocorrências.
        </p>
      </div>

      <div class="hm-controls">
        <div class="hm-segmented" role="group" aria-label="Filtrar situação no mapa de calor">
          <button
            type="button"
            class="hm-seg-btn tabular-nums"
            :class="{ 'is-active': statusScope === 'all' }"
            :aria-pressed="statusScope === 'all'"
            @click="statusScope = 'all'"
          >
            Todas ({{ allTotalCount }})
          </button>
          <button
            type="button"
            class="hm-seg-btn tabular-nums"
            :class="{ 'is-active': statusScope === 'open' }"
            :aria-pressed="statusScope === 'open'"
            @click="statusScope = 'open'"
          >
            Só abertas ({{ openTotalCount }})
          </button>
        </div>

        <button
          type="button"
          class="hm-tool-btn"
          :aria-pressed="showLabels"
          :disabled="heatmapData.clusters.length === 0"
          @click="showLabels = !showLabels"
        >
          <PanelIcon :name="showLabels ? 'eye' : 'eye-off'" :size="15" />
          <span>Rótulos</span>
        </button>

        <button
          type="button"
          class="hm-tool-btn"
          :disabled="!isMapReady || heatmapData.clusters.length === 0"
          @click="fitMapToClusters"
        >
          <PanelIcon name="locate" :size="15" />
          <span>Enquadrar</span>
        </button>
      </div>
    </div>

    <div class="hm-canvas-frame">
      <!-- Estado vazio para o filtro "Só abertas" ou sem coordenadas -->
      <div v-if="heatmapData.clusters.length === 0" class="hm-state-box">
        <span class="empty-icon" aria-hidden="true">
          <PanelIcon name="map" :size="20" />
        </span>
        <p class="hm-state-title">
          <template v-if="statusScope === 'open' && allData.clusters.length > 0">
            Nenhuma ocorrência em aberto com bairro e localização neste recorte
          </template>
          <template v-else>
            Sem ocorrências com bairro e coordenadas válidas para desenhar o mapa de calor
          </template>
        </p>
        <button
          v-if="statusScope === 'open' && allData.clusters.length > 0"
          type="button"
          class="hm-tool-btn"
          @click="statusScope = 'all'"
        >
          Mostrar todas ({{ allTotalCount }})
        </button>
      </div>

      <!-- Erro ao carregar Google Maps -->
      <div v-else-if="mapError" class="hm-state-box is-error" role="alert">
        <PanelIcon name="alert-triangle" :size="22" />
        <p class="hm-state-title">Não foi possível carregar o mapa de calor</p>
        <p class="hm-state-desc">{{ mapError }}</p>
        <button type="button" class="btn-retry-load" @click="retryInitMap">
          <PanelIcon name="refresh" :size="14" />
          <span>Tentar novamente</span>
        </button>
      </div>

      <!-- Mapa Google Maps + overlay térmico em canvas -->
      <template v-else>
        <div v-if="!isMapReady" class="hm-loading-overlay" role="status">
          <div class="spinner-circle" aria-hidden="true"></div>
          <span>Carregando mapa de calor...</span>
        </div>
        <div
          ref="mapContainerRef"
          class="hm-map-container"
          role="region"
          :aria-label="`Mapa de calor com ${heatmapData.clusters.length} bairro(s) mapeado(s). Para navegar pelo teclado em formato de lista, use o ranking abaixo.`"
        ></div>
      </template>
    </div>

    <!-- Barra inferior: legenda térmica + resumo do bairro em destaque -->
    <div v-if="heatmapData.clusters.length > 0 && !mapError" class="hm-footer">
      <div class="hm-legend" aria-label="Legenda de intensidade do calor">
        <span class="hm-legend-label">Menor</span>
        <span class="hm-legend-ramp" aria-hidden="true"></span>
        <span class="hm-legend-label tabular-nums">Maior ({{ heatmapData.maxCount }})</span>
      </div>

      <p class="hm-readout tabular-nums" role="status" aria-live="polite">
        <template v-if="hoveredCluster">
          <strong>{{ hoveredCluster.label }}</strong> ·
          {{ hoveredCluster.count }} {{ hoveredCluster.count === 1 ? 'ocorrência' : 'ocorrências' }}
          <template v-if="statusScope === 'all'">
            ({{ hoveredCluster.abertas }} {{ hoveredCluster.abertas === 1 ? 'aberta' : 'abertas' }})
          </template>
          <template v-if="hoveredCluster.lastAt"> · última em {{ formatDate(hoveredCluster.lastAt) }}</template>
          — clique para filtrar na lista
        </template>
        <template v-else>
          {{ heatmapData.clusters.length }} {{ heatmapData.clusters.length === 1 ? 'bairro mapeado' : 'bairros mapeados' }}
          ({{ heatmapData.mappedIncidents }} {{ heatmapData.mappedIncidents === 1 ? 'ocorrência' : 'ocorrências' }})
          · toque ou clique em um rótulo para filtrar.
        </template>
      </p>
    </div>

    <p v-if="heatmapData.unmappedIncidents > 0" class="hm-unmapped-note tabular-nums">
      <PanelIcon name="info" :size="14" />
      <span>
        {{ heatmapData.unmappedIncidents }}
        {{ heatmapData.unmappedIncidents === 1 ? 'ocorrência sem bairro ou coordenadas válidas não entra' : 'ocorrências sem bairro ou coordenadas válidas não entram' }}
        no mapa de calor.
      </span>
    </p>
  </section>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, watch, nextTick, onMounted, onBeforeUnmount, markRaw } from 'vue';
import type { ReportedIncident } from '~/types';
import {
  computeNeighborhoodHeatmap,
  type CriticalPointNatureza,
  type NeighborhoodHeatCluster
} from '~/utils/multeiCriticalPoints';
import PanelIcon from '../PanelIcon.vue';

const props = defineProps<{
  incidents: ReportedIncident[];
  natureza?: CriticalPointNatureza;
}>();

const emit = defineEmits<{
  (e: 'select-neighborhood', payload: { key: string; label: string; abertas: number }): void;
}>();

const GOOGLE_MAPS_CALLBACK = '__valepcdInitGoogleMaps';
const DEFAULT_CENTER = { lat: -23.55052, lng: -46.633308 };

// Rampa sequencial acessível (evita verde/vermelho): amarelo suave → laranja → vermelho → roxo Vale PcD
const COLOR_STOPS: ReadonlyArray<[number, number, number, number, number]> = [
  [0.0, 253, 230, 138, 0],
  [0.14, 253, 224, 71, 95],
  [0.4, 249, 115, 22, 155],
  [0.7, 220, 38, 38, 200],
  [1.0, 134, 0, 125, 232]
];

function buildColorLut(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let low = COLOR_STOPS[0]!;
    let high = COLOR_STOPS[COLOR_STOPS.length - 1]!;
    for (let s = 0; s < COLOR_STOPS.length - 1; s++) {
      const a = COLOR_STOPS[s]!;
      const b = COLOR_STOPS[s + 1]!;
      if (t >= a[0] && t <= b[0]) {
        low = a;
        high = b;
        break;
      }
    }
    const span = Math.max(0.0001, high[0] - low[0]);
    const localT = (t - low[0]) / span;
    const base = i * 4;
    lut[base] = Math.round(low[1] + (high[1] - low[1]) * localT);
    lut[base + 1] = Math.round(low[2] + (high[2] - low[2]) * localT);
    lut[base + 2] = Math.round(low[3] + (high[3] - low[3]) * localT);
    lut[base + 3] = Math.round(low[4] + (high[4] - low[4]) * localT);
  }
  return lut;
}

const COLOR_LUT = buildColorLut();

// Mapa base dessaturado sem POIs ruidosos para destacar a mancha térmica e os rótulos
const MUTED_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#f1f5f9' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#475569' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#ffffff' }, { weight: 3 }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#cbd5e1' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#e2e8f0' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#cbd5e1' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#dbeafe' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#e9eef2' }] }
];

const config = useRuntimeConfig();

const statusScope = ref<'all' | 'open'>('all');
const showLabels = ref(true);
const hoveredCluster = ref<NeighborhoodHeatCluster | null>(null);
const mapContainerRef = ref<HTMLElement | null>(null);
const mapInstance = shallowRef<google.maps.Map | null>(null);
const overlayInstance = shallowRef<google.maps.OverlayView | null>(null);
const isMapReady = ref(false);
const mapError = ref('');

let resizeObserver: ResizeObserver | null = null;
let idleListener: google.maps.MapsEventListener | null = null;
let lastDatasetSignature = '';

const allData = computed(() =>
  computeNeighborhoodHeatmap(props.incidents, { natureza: props.natureza, onlyOpen: false })
);

const openData = computed(() =>
  computeNeighborhoodHeatmap(props.incidents, { natureza: props.natureza, onlyOpen: true })
);

const heatmapData = computed(() => (statusScope.value === 'open' ? openData.value : allData.value));
const allTotalCount = computed(() => allData.value.mappedIncidents);
const openTotalCount = computed(() => openData.value.mappedIncidents);

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function getTierClass(count: number, maxCount: number): string {
  const ratio = maxCount > 0 ? count / maxCount : 0;
  if (ratio >= 0.78) return 'is-critical';
  if (ratio >= 0.5) return 'is-high';
  if (ratio >= 0.25) return 'is-medium';
  return 'is-low';
}

function loadGoogleMapsScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const win = window as unknown as Record<string, any>;

  const ensureCoreClasses = async () => {
    const g = win.google?.maps;
    if (g && (!g.Map || !g.OverlayView) && typeof g.importLibrary === 'function') {
      await g.importLibrary('maps');
    }
  };

  if (win.google?.maps) {
    return ensureCoreClasses();
  }

  if (win.__googleMapsLoaderPromise) {
    return Promise.resolve(win.__googleMapsLoaderPromise).then(ensureCoreClasses);
  }

  const apiKey = String(config.public.googleMapsApiKey || '').trim();
  if (!apiKey) {
    return Promise.reject(new Error('Chave do Google Maps não configurada neste ambiente.'));
  }

  win.__googleMapsLoaderPromise = new Promise<void>((resolve, reject) => {
    win[GOOGLE_MAPS_CALLBACK] = () => {
      delete win[GOOGLE_MAPS_CALLBACK];
      resolve();
    };
    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=geocoding&v=quarterly&loading=async&callback=${GOOGLE_MAPS_CALLBACK}`;
    script.async = true;
    script.onerror = () => {
      win.__googleMapsLoaderPromise = null;
      reject(new Error('Verifique sua conexão com a internet e tente novamente.'));
    };
    document.head.appendChild(script);
  });

  return Promise.resolve(win.__googleMapsLoaderPromise).then(ensureCoreClasses);
}

function createHeatmapOverlay(googleMaps: typeof google.maps): google.maps.OverlayView {
  let canvasEl: HTMLCanvasElement | null = null;
  let offscreenEl: HTMLCanvasElement | null = null;
  let labelsLayerEl: HTMLDivElement | null = null;
  let activeButtons: HTMLButtonElement[] = [];

  const clearButtons = () => {
    for (const btn of activeButtons) {
      btn.remove();
    }
    activeButtons = [];
  };

  const stampRadial = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    alpha: number
  ) => {
    if (radius <= 0 || alpha <= 0.005) return;
    const clampedAlpha = Math.min(1, alpha);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, `rgba(0, 0, 0, ${clampedAlpha.toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(0, 0, 0, ${(clampedAlpha * 0.52).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };

  class NeighborhoodCanvasOverlay extends googleMaps.OverlayView {
    override onAdd(): void {
      canvasEl = document.createElement('canvas');
      canvasEl.className = 'hm-overlay-canvas';
      canvasEl.setAttribute('aria-hidden', 'true');
      canvasEl.style.position = 'absolute';
      canvasEl.style.pointerEvents = 'none';

      labelsLayerEl = document.createElement('div');
      labelsLayerEl.className = 'hm-labels-layer';
      labelsLayerEl.style.position = 'absolute';
      labelsLayerEl.style.pointerEvents = 'none';

      offscreenEl = document.createElement('canvas');

      const panes = this.getPanes();
      panes?.overlayLayer.appendChild(canvasEl);
      panes?.overlayMouseTarget.appendChild(labelsLayerEl);
    }

    override onRemove(): void {
      clearButtons();
      canvasEl?.remove();
      labelsLayerEl?.remove();
      canvasEl = null;
      labelsLayerEl = null;
      offscreenEl = null;
    }

    override draw(): void {
      const projection = this.getProjection();
      const map = this.getMap() as google.maps.Map | null;
      const container = mapContainerRef.value;
      if (!projection || !map || !container || !canvasEl || !offscreenEl || !labelsLayerEl) return;

      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) return;

      const bounds = map.getBounds();
      const zoom = map.getZoom() ?? 12;
      if (!bounds) return;

      const ne = projection.fromLatLngToDivPixel(bounds.getNorthEast());
      const sw = projection.fromLatLngToDivPixel(bounds.getSouthWest());
      if (!ne || !sw) return;

      const originX = sw.x;
      const originY = ne.y;

      canvasEl.style.left = `${originX}px`;
      canvasEl.style.top = `${originY}px`;
      canvasEl.style.width = `${width}px`;
      canvasEl.style.height = `${height}px`;
      if (canvasEl.width !== width || canvasEl.height !== height) {
        canvasEl.width = width;
        canvasEl.height = height;
      }

      // Renderização térmica em resolução reduzida (0.5×) para fluidez e suavidade extra
      const scale = 0.5;
      const bufW = Math.max(1, Math.round(width * scale));
      const bufH = Math.max(1, Math.round(height * scale));
      if (offscreenEl.width !== bufW || offscreenEl.height !== bufH) {
        offscreenEl.width = bufW;
        offscreenEl.height = bufH;
      }

      labelsLayerEl.style.left = `${originX}px`;
      labelsLayerEl.style.top = `${originY}px`;
      labelsLayerEl.style.width = `${width}px`;
      labelsLayerEl.style.height = `${height}px`;

      const ctx = canvasEl.getContext('2d');
      const alphaCtx = offscreenEl.getContext('2d', { willReadFrequently: true });
      if (!ctx || !alphaCtx) return;

      ctx.clearRect(0, 0, width, height);
      alphaCtx.clearRect(0, 0, bufW, bufH);
      clearButtons();

      const { clusters, maxCount } = heatmapData.value;
      if (clusters.length === 0 || maxCount <= 0) return;

      const centerLat = map.getCenter()?.lat() ?? DEFAULT_CENTER.lat;
      const metersPerPixel =
        (156543.03392 * Math.cos((centerLat * Math.PI) / 180)) / Math.pow(2, zoom);
      const safeMpp = Math.max(0.25, metersPerPixel);
      const pad = 160;

      const projectedClusters: Array<{
        cluster: NeighborhoodHeatCluster;
        x: number;
        y: number;
      }> = [];

      // Passo 1: acumula densidade no buffer alfa usando espalhamento real + pontos internos no zoom próximo
      const detailBlend = Math.min(1, Math.max(0, (zoom - 13) / 3));

      for (const cluster of clusters) {
        const divPt = projection.fromLatLngToDivPixel(
          new googleMaps.LatLng(cluster.latitude, cluster.longitude)
        );
        if (!divPt) continue;
        const x = divPt.x - originX;
        const y = divPt.y - originY;
        const spreadPx = Math.min(135, Math.max(36, cluster.spreadMeters / safeMpp));

        if (x >= -pad && x <= width + pad && y >= -pad && y <= height + pad) {
          const norm = Math.pow(cluster.count / maxCount, 0.72);
          const baseWeight = 0.28 + 0.68 * norm;
          const centroidWeight = baseWeight * (1 - detailBlend * 0.48);
          stampRadial(alphaCtx, x * scale, y * scale, spreadPx * scale, centroidWeight);
          projectedClusters.push({ cluster, x, y });
        }

        if (cluster.points.length > 1) {
          const ptRadius = Math.min(48, Math.max(16, spreadPx * 0.42)) * scale;
          const perPointWeight = Math.min(
            0.42,
            (0.16 + 0.34 * detailBlend) * (cluster.count / maxCount) / Math.sqrt(cluster.points.length)
          );
          for (const rawPt of cluster.points) {
            const p = projection.fromLatLngToDivPixel(
              new googleMaps.LatLng(rawPt.latitude, rawPt.longitude)
            );
            if (!p) continue;
            const px = p.x - originX;
            const py = p.y - originY;
            if (px < -pad || px > width + pad || py < -pad || py > height + pad) continue;
            stampRadial(alphaCtx, px * scale, py * scale, ptRadius, perPointWeight);
          }
        }
      }

      // Passo 2: mapeia densidade alfa para a rampa de cores acessível
      const imgData = alphaCtx.getImageData(0, 0, bufW, bufH);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3]!;
        if (a === 0) continue;
        const lutOffset = a * 4;
        data[i] = COLOR_LUT[lutOffset]!;
        data[i + 1] = COLOR_LUT[lutOffset + 1]!;
        data[i + 2] = COLOR_LUT[lutOffset + 2]!;
        data[i + 3] = COLOR_LUT[lutOffset + 3]!;
      }
      alphaCtx.putImageData(imgData, 0, 0);

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(offscreenEl, 0, 0, width, height);
      ctx.restore();

      // Rótulos clicáveis seguros via DOM (sem innerHTML), com detecção simples de colisão
      if (!showLabels.value) return;

      const occupied: Array<{ left: number; right: number; top: number; bottom: number }> = [];
      const overlaps = (box: { left: number; right: number; top: number; bottom: number }) =>
        occupied.some(
          (o) => !(box.right < o.left || box.left > o.right || box.bottom < o.top || box.top > o.bottom)
        );

      const frag = document.createDocumentFragment();
      for (const { cluster, x, y } of projectedClusters) {
        if (x < 18 || x > width - 18 || y < 18 || y > height - 18) continue;

        const tier = getTierClass(cluster.count, maxCount);
        const countLabel = String(cluster.count);
        const estWidth = Math.min(200, Math.max(76, cluster.label.length * 7.1 + countLabel.length * 8 + 34));
        const estHeight = 28;
        const pillBox = {
          left: x - estWidth / 2 - 4,
          right: x + estWidth / 2 + 4,
          top: y - estHeight / 2 - 4,
          bottom: y + estHeight / 2 + 4
        };
        const compactBox = {
          left: x - 16,
          right: x + 16,
          top: y - 16,
          bottom: y + 16
        };

        let isCompact = false;
        if (overlaps(pillBox)) {
          if (overlaps(compactBox)) continue;
          isCompact = true;
          occupied.push(compactBox);
        } else {
          occupied.push(pillBox);
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = isCompact ? `hm-bairro-dot ${tier}` : `hm-bairro-pill ${tier}`;
        btn.style.left = `${x}px`;
        btn.style.top = `${y}px`;
        const summary =
          statusScope.value === 'open'
            ? `${cluster.label}: ${cluster.count} ${cluster.count === 1 ? 'ocorrência aberta' : 'ocorrências abertas'}`
            : `${cluster.label}: ${cluster.count} ${cluster.count === 1 ? 'ocorrência' : 'ocorrências'} (${cluster.abertas} ${cluster.abertas === 1 ? 'aberta' : 'abertas'})`;
        btn.title = `${summary} — clique para filtrar`;
        btn.setAttribute('aria-label', `${summary}. Filtrar lista por este bairro.`);

        if (isCompact) {
          btn.textContent = countLabel;
        } else {
          const nameSpan = document.createElement('span');
          nameSpan.className = 'hm-pill-name';
          nameSpan.textContent = cluster.label;
          const badgeSpan = document.createElement('span');
          badgeSpan.className = 'hm-pill-count';
          badgeSpan.textContent = countLabel;
          btn.appendChild(nameSpan);
          btn.appendChild(badgeSpan);
        }

        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('mouseenter', () => {
          hoveredCluster.value = cluster;
        });
        btn.addEventListener('focus', () => {
          hoveredCluster.value = cluster;
        });
        btn.addEventListener('mouseleave', () => {
          if (hoveredCluster.value?.key === cluster.key) hoveredCluster.value = null;
        });
        btn.addEventListener('blur', () => {
          if (hoveredCluster.value?.key === cluster.key) hoveredCluster.value = null;
        });
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          emit('select-neighborhood', {
            key: cluster.key,
            label: cluster.label,
            abertas: cluster.abertas
          });
        });

        activeButtons.push(btn);
        frag.appendChild(btn);
      }

      labelsLayerEl.appendChild(frag);
    }
  }

  return markRaw(new NeighborhoodCanvasOverlay());
}

function fitMapToClusters(): void {
  const map = mapInstance.value;
  const g = typeof window !== 'undefined' ? (window as any).google?.maps : null;
  const clusters = heatmapData.value.clusters;
  if (!map || !g || clusters.length === 0) return;

  if (clusters.length === 1 && clusters[0]!.points.length <= 1) {
    map.setCenter({ lat: clusters[0]!.latitude, lng: clusters[0]!.longitude });
    map.setZoom(14);
    return;
  }

  const bounds = new g.LatLngBounds();
  for (const c of clusters) {
    for (const pt of c.points) {
      bounds.extend({ lat: pt.latitude, lng: pt.longitude });
    }
  }
  map.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
  g.event.addListenerOnce(map, 'idle', () => {
    if ((map.getZoom() ?? 14) > 15) {
      map.setZoom(15);
    }
  });
}

function redrawOverlay(): void {
  hoveredCluster.value = null;
  overlayInstance.value?.draw();
}

function datasetSignature(clusters: NeighborhoodHeatCluster[]): string {
  return clusters.map((c) => `${c.key}:${c.geoCount}`).join('|');
}

function teardownMap(): void {
  idleListener?.remove();
  idleListener = null;
  resizeObserver?.disconnect();
  resizeObserver = null;
  overlayInstance.value?.setMap(null);
  overlayInstance.value = null;
  mapInstance.value = null;
  isMapReady.value = false;
}

async function initMap(): Promise<void> {
  if (typeof window === 'undefined' || mapInstance.value) return;
  if (heatmapData.value.clusters.length === 0 || !mapContainerRef.value) return;

  mapError.value = '';
  try {
    await loadGoogleMapsScript();
    const googleMaps = window.google?.maps;
    if (!googleMaps?.Map || !googleMaps?.OverlayView) {
      throw new Error('Serviço de mapas indisponível no momento.');
    }
    if (!mapContainerRef.value) return;

    const first = heatmapData.value.clusters[0];
    const center = first ? { lat: first.latitude, lng: first.longitude } : DEFAULT_CENTER;

    const map = markRaw(
      new googleMaps.Map(mapContainerRef.value, {
        center,
        zoom: 12,
        styles: MUTED_MAP_STYLES,
        zoomControl: true,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: true,
        gestureHandling: 'cooperative'
      })
    );

    const overlay = createHeatmapOverlay(googleMaps);
    overlay.setMap(map);

    mapInstance.value = map;
    overlayInstance.value = overlay;
    lastDatasetSignature = datasetSignature(heatmapData.value.clusters);
    fitMapToClusters();

    idleListener = map.addListener('idle', () => {
      overlay.draw();
    });

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        googleMaps.event.trigger(map, 'resize');
        overlay.draw();
      });
      resizeObserver.observe(mapContainerRef.value);
    }

    isMapReady.value = true;
  } catch (err: any) {
    mapError.value = err?.message || 'Não foi possível inicializar o mapa.';
  }
}

async function retryInitMap(): Promise<void> {
  teardownMap();
  await nextTick();
  await initMap();
}

watch(heatmapData, async (next) => {
  if (next.clusters.length === 0) {
    teardownMap();
    lastDatasetSignature = '';
    return;
  }
  await nextTick();
  if (!mapInstance.value) {
    await initMap();
    return;
  }
  const sig = datasetSignature(next.clusters);
  if (sig !== lastDatasetSignature) {
    lastDatasetSignature = sig;
    fitMapToClusters();
  }
  redrawOverlay();
});

watch(showLabels, () => {
  overlayInstance.value?.draw();
});

onMounted(() => {
  if (heatmapData.value.clusters.length > 0) {
    void initMap();
  }
});

onBeforeUnmount(() => {
  teardownMap();
});
</script>

<style scoped>
.heatmap-section {
  border: 1px solid var(--pp-border);
  border-radius: 14px;
  padding: 1rem 1.05rem;
  background: var(--pp-surface-alt);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.hm-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.hm-header-copy {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
  min-width: 0;
}

.hm-title {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
}

.hm-subtitle {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.4;
  color: var(--pp-text-secondary);
}

.hm-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.hm-segmented {
  display: inline-flex;
  border: 1px solid var(--pp-border-strong);
  border-radius: var(--pp-btn-radius, 10px);
  overflow: hidden;
  background: var(--pp-surface);
}

.hm-seg-btn {
  min-height: 38px;
  padding: 0.4rem 0.85rem;
  border: none;
  background: transparent;
  color: var(--pp-text-primary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.hm-seg-btn + .hm-seg-btn {
  border-left: 1px solid var(--pp-border);
}

.hm-seg-btn.is-active {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.hm-seg-btn:focus-visible {
  outline: 2.5px solid var(--pp-accent);
  outline-offset: -3px;
  position: relative;
  z-index: 1;
}

.hm-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.36rem;
  min-height: 38px;
  padding: 0.4rem 0.8rem;
  border-radius: var(--pp-btn-radius, 10px);
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.hm-tool-btn[aria-pressed='true'] {
  background: var(--pp-selected-bg);
  border-color: var(--pp-selected-border);
  color: var(--pp-accent-ink);
}

.hm-tool-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.hm-canvas-frame {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  min-height: 340px;
}

.hm-map-container {
  width: 100%;
  height: clamp(340px, 50dvh, 480px);
}

.hm-loading-overlay,
.hm-state-box {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 1.5rem;
  text-align: center;
  background: var(--pp-surface);
  color: var(--pp-text-secondary);
  font-size: 0.88rem;
  z-index: 3;
}

.hm-state-box.is-error {
  color: var(--pp-red-text);
  background: var(--pp-red-bg);
}

.hm-state-title {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.hm-state-box.is-error .hm-state-title {
  color: inherit;
}

.hm-state-desc {
  margin: 0;
  font-size: 0.84rem;
  max-width: 48ch;
}

.hm-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.55rem 1rem;
}

.hm-legend {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  flex-shrink: 0;
}

.hm-legend-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.hm-legend-ramp {
  display: inline-block;
  width: 112px;
  height: 10px;
  border-radius: 9999px;
  border: 1px solid var(--pp-border);
  background: linear-gradient(90deg, #fef08a 0%, #f97316 38%, #dc2626 70%, #86007d 100%);
}

.hm-readout {
  margin: 0;
  font-size: 0.82rem;
  color: var(--pp-text-secondary);
  line-height: 1.35;
}

.hm-readout strong {
  color: var(--pp-text-primary);
}

.hm-unmapped-note {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

/* Rótulos clicáveis inseridos no overlayMouseTarget do Google Maps (alto contraste sobre mapa claro dessaturado) */
.hm-map-container :deep(.hm-bairro-pill),
.hm-map-container :deep(.hm-bairro-dot) {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.1;
  color: #0f172a;
  background: rgba(255, 255, 255, 0.95);
  border: 1.5px solid #94a3b8;
  border-radius: 9999px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.22);
  cursor: pointer;
  white-space: nowrap;
  padding: 0.24rem 0.3rem 0.24rem 0.58rem;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.hm-map-container :deep(.hm-bairro-dot) {
  padding: 0;
  min-width: 26px;
  height: 26px;
  justify-content: center;
  font-variant-numeric: tabular-nums;
}

.hm-map-container :deep(.hm-bairro-pill:hover),
.hm-map-container :deep(.hm-bairro-dot:hover),
.hm-map-container :deep(.hm-bairro-pill:focus-visible),
.hm-map-container :deep(.hm-bairro-dot:focus-visible) {
  transform: translate(-50%, -50%) scale(1.06);
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.32);
  z-index: 10;
}

.hm-map-container :deep(.hm-bairro-pill:focus-visible),
.hm-map-container :deep(.hm-bairro-dot:focus-visible) {
  outline: 2.5px solid #86007d;
  outline-offset: 2px;
}

.hm-map-container :deep(.hm-pill-name) {
  max-width: 145px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hm-map-container :deep(.hm-pill-count) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 0.36rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: #334155;
  color: #ffffff;
}

.hm-map-container :deep(.is-low) {
  border-color: #ca8a04;
}

.hm-map-container :deep(.is-low .hm-pill-count) {
  background: #854d0e;
  color: #ffffff;
}

.hm-map-container :deep(.is-medium) {
  border-color: #ea580c;
}

.hm-map-container :deep(.is-medium .hm-pill-count) {
  background: #c2410c;
  color: #ffffff;
}

.hm-map-container :deep(.is-high) {
  border-color: #dc2626;
}

.hm-map-container :deep(.is-high .hm-pill-count) {
  background: #b91c1c;
  color: #ffffff;
}

.hm-map-container :deep(.is-critical) {
  border-color: #86007d;
}

.hm-map-container :deep(.is-critical .hm-pill-count),
.hm-map-container :deep(.hm-bairro-dot.is-critical) {
  background: #86007d;
  color: #ffffff;
}

@media (max-width: 960px), (pointer: coarse) {
  .hm-seg-btn,
  .hm-tool-btn {
    min-height: 44px;
  }
}

@media (max-width: 520px) {
  .hm-controls,
  .hm-segmented {
    width: 100%;
  }

  .hm-seg-btn {
    flex: 1 1 auto;
    justify-content: center;
  }
}
</style>
