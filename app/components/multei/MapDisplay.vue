<template>
  <div
    class="map-display-wrapper"
    :class="{ 'is-dark-theme': isDarkTheme }"
    :style="{
      height: props.height,
      minHeight: props.height,
      '--mp-map-bottom-pad': mapControlsBottomPad
    }"
  >
    <!-- Estado de carregamento -->
    <div v-if="!isReady && !mapError" class="map-loading-overlay">
      <LoadingSpinner />
      <p class="map-loading-text">Carregando mapa...</p>
    </div>

    <!-- Estado de erro (F32, F66) -->
    <div v-else-if="mapError" class="map-error-overlay" role="alert">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75" stroke="currentColor"
        class="map-error-icon" aria-hidden="true" focusable="false">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
      </svg>
      <h2 class="map-error-title">Não foi possível carregar o mapa</h2>
      <p class="map-error-desc">{{ mapError }}</p>
      <p class="map-error-sub">Verifique sua conexão com a internet e tente novamente.</p>
      <button type="button" class="map-error-retry" :disabled="isRetryingMap" @click="retryLoadMap">
        {{ isRetryingMap ? 'Tentando novamente...' : 'Tentar novamente' }}
      </button>
    </div>

    <span v-if="myLocationStatus" class="sr-only" role="status" aria-live="polite">{{ myLocationStatus }}</span>

    <!-- Elemento do Canvas do Google Maps -->
    <div ref="mapContainer" class="map-canvas-element" :style="{ height: props.height, minHeight: props.height }" />

    <!-- Pino centralizado de alta visibilidade para marcação e ajuste de local -->
    <div v-if="pinLocation" class="map-center-pin" title="Local selecionado no mapa">
      <div class="pin-marker">
        <svg viewBox="0 0 32 44" width="36" height="48" class="pin-svg">
          <defs>
            <filter id="pin-drop-shadow" x="-25%" y="-20%" width="150%" height="150%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000000" flood-opacity="0.45" />
            </filter>
          </defs>
          <!-- Corpo do pino em vermelho vibrante -->
          <path
            d="M16 0C7.16 0 0 7.16 0 16c0 11.8 16 28 16 28s16-16.2 16-28c0-8.84-7.16-16-16-16z"
            fill="#dc2626"
            stroke="#ffffff"
            stroke-width="2"
            filter="url(#pin-drop-shadow)"
          />
          <!-- Círculo interno branco com alvo central -->
          <circle cx="16" cy="15" r="5.5" fill="#ffffff" />
          <circle cx="16" cy="15" r="2.5" fill="#dc2626" />
        </svg>
      </div>
      <div class="pin-ground-shadow"></div>
    </div>
  </div>
</template>

<script setup>
  import { ref, shallowRef, markRaw, onMounted, onBeforeUnmount, watch, computed } from 'vue';
import LoadingSpinner from './LoadingSpinner.vue';
import { requestUserLocation } from '~/services/geoService';

const props = defineProps({
  incidents: {
    type: Array,
    default: () => []
  },
  initialCenter: {
    type: Object,
    default: () => ({ latitude: -23.55052, longitude: -46.633308 })
  },
  initialZoom: {
    type: Number,
    default: 15
  },
  isMapApiLoaded: {
    type: Boolean,
    default: false
  },
  pinLocation: {
    type: Object,
    default: null
  },
  anchorLocation: {
    type: Object,
    default: null
  },
  maxRadiusMeters: {
    type: Number,
    default: 0
  },
  height: {
    type: String,
    default: '600px'
  },
  showUserLocationDot: {
    type: Boolean,
    default: true
  },
  bottomPadding: {
    type: Number,
    default: 0
  },
  // ID da ocorrência a destacar (ex.: "Abrir local no Multei" vindo do painel). O pino correspondente
  // fica maior, com cor de destaque, acima dos demais, com pulso, e o mapa centraliza nele.
  highlightIncidentId: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['markerClick', 'pinLocationChange', 'boundsChange', 'userLocationFound', 'userLocationError', 'radiusLimitReached']);

const config = useRuntimeConfig();
// F74: sem chave literal de fallback no componente cliente
const mapsApiKey = String(config.public.googleMapsApiKey || '').trim();

const mapContainer = ref(null);
const map = shallowRef(null);
const clusterer = shallowRef(null);
const mapError = ref(null);
const isRetryingMap = ref(false);
const myLocationStatus = ref('');
const isApiLoaded = ref(false);
const sharedTheme = useState('theme', () => 'light');
const isDarkTheme = ref(sharedTheme.value === 'dark');
let themeObserver = null;

const DARK_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#1d263a' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#cbd5e1' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#f1f5f9' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#222d44' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#17302d' }] },
  { featureType: 'poi.park', elementType: 'labels.text.fill', stylers: [{ color: '#86efac' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2c374e' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#161d2d' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#cbd5e1' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#384661' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#475569' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#1e293b' }] },
  { featureType: 'road.highway', elementType: 'labels.text.fill', stylers: [{ color: '#fde68a' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#26324a' }] },
  { featureType: 'transit.station', elementType: 'labels.text.fill', stylers: [{ color: '#cbd5e1' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#93c5fd' }] },
  { featureType: 'water', elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] }
];

const readIsDarkTheme = () => {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr === 'dark';
  }
  return sharedTheme.value === 'dark';
};

const applyMapTheme = () => {
  if (!map.value) return;
  const dark = isDarkTheme.value;
  map.value.setOptions({
    styles: dark ? DARK_MAP_STYLES : [],
    backgroundColor: dark ? '#0f172a' : '#e5e7eb'
  });
};

watch(sharedTheme, () => {
  isDarkTheme.value = readIsDarkTheme();
});

watch(isDarkTheme, () => {
  applyMapTheme();
});

let authFailureHandler = null;
let listenerRef = null;
let dragendListenerRef = null;
let clickListenerRef = null;
let zoomListenerRef = null;
let boundsListenerRef = null;
let isInitialPanDone = false;
let activeMarkers = [];
let activeSpiderLines = [];
let activeSpiderDots = [];
let userLocationMarker = null;
let userLocationHalo = null;
let radiusBoundaryCircle = null;

const clampToAnchorRadius = (targetLat, targetLng) => {
  const maxMeters = Number(props.maxRadiusMeters || 0);
  const anchor = props.anchorLocation;
  if (
    maxMeters <= 0 ||
    !anchor ||
    !Number.isFinite(anchor.latitude) ||
    !Number.isFinite(anchor.longitude)
  ) {
    return { latitude: targetLat, longitude: targetLng, clamped: false, distance: 0 };
  }

  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(targetLat - anchor.latitude);
  const dLng = toRad(targetLng - anchor.longitude);
  const lat1 = toRad(anchor.latitude);
  const lat2 = toRad(targetLat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  if (distance <= maxMeters || distance === 0) {
    return { latitude: targetLat, longitude: targetLng, clamped: false, distance: Math.round(distance) };
  }

  const ratio = maxMeters / distance;
  return {
    latitude: Number((anchor.latitude + (targetLat - anchor.latitude) * ratio).toFixed(6)),
    longitude: Number((anchor.longitude + (targetLng - anchor.longitude) * ratio).toFixed(6)),
    clamped: true,
    distance: maxMeters
  };
};

const updateRadiusBoundaryCircle = () => {
  if (!map.value || !window.google?.maps) return;
  const googleMaps = window.google.maps;
  const maxMeters = Number(props.maxRadiusMeters || 0);
  const anchor = props.anchorLocation;

  if (
    props.pinLocation &&
    maxMeters > 0 &&
    anchor &&
    Number.isFinite(anchor.latitude) &&
    Number.isFinite(anchor.longitude)
  ) {
    const centerPos = { lat: Number(anchor.latitude), lng: Number(anchor.longitude) };
    if (!radiusBoundaryCircle) {
      radiusBoundaryCircle = new googleMaps.Circle({
        strokeColor: '#86007D',
        strokeOpacity: 0.7,
        strokeWeight: 2,
        fillColor: '#86007D',
        fillOpacity: 0.07,
        map: map.value,
        center: centerPos,
        radius: maxMeters,
        clickable: false,
        zIndex: 5
      });
    } else {
      radiusBoundaryCircle.setCenter(centerPos);
      radiusBoundaryCircle.setRadius(maxMeters);
      radiusBoundaryCircle.setMap(map.value);
    }
    updateUserLocationDot(centerPos.lat, centerPos.lng);
  } else if (radiusBoundaryCircle) {
    radiusBoundaryCircle.setMap(null);
  }
};

const mapControlsBottomPad = computed(() => {
  const raw = Math.max(0, Number(props.bottomPadding) || 0);
  if (raw <= 0) return '0px';
  // Limita o deslocamento em telas muito baixas para não colidir com o topo do mapa
  return `${Math.min(200, Math.round(raw + 4))}px`;
});

const isReady = computed(() => {
  return (props.isMapApiLoaded || isApiLoaded.value) && !!map.value;
});

// Biblioteca de agrupamento de marcadores, resolvida sob demanda.
// Usa `import()` dinâmico (e não um import estático no topo) por dois motivos:
// 1. Mantém o código fora do bundle inicial — só baixa quando o mapa monta.
// 2. Evita que o módulo seja avaliado no SSR, onde `window`/`google` não existem.
let clustererLib = null;

const loadClustererScript = async () => {
  if (typeof window === 'undefined') return;
  if (clustererLib) return;

  try {
    clustererLib = await import('@googlemaps/markerclusterer');
  } catch (err) {
    // O agrupamento é um aprimoramento progressivo: sem ele os pins ainda
    // aparecem individualmente, então a falha não deve quebrar o mapa.
    console.warn('[MapDisplay] Não foi possível carregar o agrupador de marcadores:', err);
    clustererLib = null;
  }
};

const GOOGLE_MAPS_CALLBACK = '__valepcdInitGoogleMaps';

const loadGoogleMapsScript = () => {
  if (typeof window === 'undefined') return Promise.resolve();

  if (window.google?.maps) {
    isApiLoaded.value = true;
    return Promise.resolve();
  }

  // O promise fica no `window` porque o MapDisplay pode ser montado mais de uma vez
  // (mapa principal + modal), e o script só pode ser injetado uma única vez.
  if (window.__googleMapsLoaderPromise) {
    return window.__googleMapsLoaderPromise.then(() => {
      isApiLoaded.value = true;
    });
  }

  if (!mapsApiKey) {
    console.error('[MapDisplay] NUXT_PUBLIC_GOOGLE_MAPS_API_KEY não configurada.');
    mapError.value = 'O serviço de mapa está temporariamente indisponível no momento.';
    return Promise.reject(new Error('Missing Google Maps API key'));
  }

  window.__googleMapsLoaderPromise = new Promise((resolve, reject) => {
    // `loading=async` exige o padrão de callback: o `onload` do script dispara antes
    // da API terminar de inicializar, então `google.maps` ainda não estaria disponível.
    window[GOOGLE_MAPS_CALLBACK] = () => {
      resolve();
      delete window[GOOGLE_MAPS_CALLBACK];
    };

    const existing = document.getElementById('google-maps-script');
    if (existing) {
      existing.remove();
    }

    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsApiKey)}&libraries=geocoding&v=quarterly&loading=async&callback=${GOOGLE_MAPS_CALLBACK}`;
    script.async = true;
    script.onerror = (err) => {
      window.__googleMapsLoaderPromise = null;
      console.error('[MapDisplay] Falha ao carregar script do Google Maps:', err);
      mapError.value = 'Não foi possível carregar o mapa agora.';
      reject(err);
    };
    document.head.appendChild(script);
  });

  return window.__googleMapsLoaderPromise.then(() => {
    isApiLoaded.value = true;
  });
};

const setupPinListeners = () => {
  if (listenerRef) {
    listenerRef.remove();
    listenerRef = null;
  }
  if (dragendListenerRef) {
    dragendListenerRef.remove();
    dragendListenerRef = null;
  }
  if (clickListenerRef) {
    clickListenerRef.remove();
    clickListenerRef = null;
  }

  if (map.value && props.pinLocation) {
    updateRadiusBoundaryCircle();

    const emitCenterPinChange = () => {
      const currentCenter = map.value?.getCenter();
      if (currentCenter) {
        const rawLat = currentCenter.lat();
        const rawLng = currentCenter.lng();
        const checked = clampToAnchorRadius(rawLat, rawLng);
        if (checked.clamped && map.value) {
          map.value.panTo({ lat: checked.latitude, lng: checked.longitude });
          emit('radiusLimitReached', checked.distance);
        }
        emit('pinLocationChange', {
          latitude: checked.latitude,
          longitude: checked.longitude,
          clamped: checked.clamped,
          distance: checked.distance
        });
      }
    };

    dragendListenerRef = map.value.addListener('dragend', emitCenterPinChange);
    listenerRef = map.value.addListener('idle', emitCenterPinChange);

    clickListenerRef = map.value.addListener('click', (e) => {
      if (e.latLng && map.value) {
        const checked = clampToAnchorRadius(e.latLng.lat(), e.latLng.lng());
        map.value.panTo({ lat: checked.latitude, lng: checked.longitude });
        if (checked.clamped) {
          emit('radiusLimitReached', checked.distance);
        }
        emit('pinLocationChange', {
          latitude: checked.latitude,
          longitude: checked.longitude,
          clamped: checked.clamped,
          distance: checked.distance
        });
      }
    });
  }
};

const clearSpiderGraphics = () => {
  activeSpiderLines.forEach(line => line.setMap(null));
  activeSpiderLines = [];
  activeSpiderDots.forEach(dot => dot.setMap(null));
  activeSpiderDots = [];
};

const emitVisibleBounds = () => {
  if (!map.value) return;
  const bounds = map.value.getBounds();
  const center = map.value.getCenter();
  if (!bounds) return;
  const ne = bounds.getNorthEast();
  const sw = bounds.getSouthWest();
  if (ne && sw) {
    emit('boundsChange', {
      north: ne.lat(),
      south: sw.lat(),
      east: ne.lng(),
      west: sw.lng(),
      zoom: map.value.getZoom() ?? null,
      center: center ? { latitude: center.lat(), longitude: center.lng() } : null
    });
  }
};

const updateSpiderGraphicsVisibility = () => {
  if (!map.value) return;
  const currentZoom = map.value.getZoom() || 15;
  const showSpider = currentZoom >= 15;
  activeSpiderLines.forEach(line => line.setMap(showSpider ? map.value : null));
  activeSpiderDots.forEach(dot => dot.setMap(showSpider ? map.value : null));
};

const updateUserLocationDot = (lat, lng) => {
  if (!map.value || !window.google?.maps) return;
  const googleMaps = window.google.maps;
  const pos = { lat, lng };
  const targetMap = props.showUserLocationDot ? map.value : null;

  if (!userLocationHalo) {
    userLocationHalo = new googleMaps.Circle({
      strokeColor: '#4285F4',
      strokeOpacity: 0.35,
      strokeWeight: 1,
      fillColor: '#4285F4',
      fillOpacity: 0.15,
      map: targetMap,
      center: pos,
      radius: 35,
      clickable: false,
      zIndex: 998
    });
  } else {
    userLocationHalo.setCenter(pos);
    userLocationHalo.setMap(targetMap);
  }

  if (!userLocationMarker) {
    userLocationMarker = new googleMaps.Marker({
      position: pos,
      map: targetMap,
      title: 'Sua localização atual',
      clickable: false,
      zIndex: 999,
      icon: {
        path: googleMaps.SymbolPath.CIRCLE,
        scale: 7,
        fillColor: '#4285F4',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2.5
      }
    });
  } else {
    userLocationMarker.setPosition(pos);
    userLocationMarker.setMap(targetMap);
  }
};

let myLocationSvgEl = null;

watch(() => props.showUserLocationDot, (visible) => {
  const targetMap = visible ? map.value : null;
  if (userLocationHalo) {
    userLocationHalo.setMap(targetMap);
  }
  if (userLocationMarker) {
    userLocationMarker.setMap(targetMap);
  }
  if (visible && !userLocationMarker && props.initialCenter) {
    const isDefaultSP =
      Math.abs(props.initialCenter.latitude - (-23.55052)) < 0.0001 &&
      Math.abs(props.initialCenter.longitude - (-46.633308)) < 0.0001;
    if (!isDefaultSP) {
      updateUserLocationDot(props.initialCenter.latitude, props.initialCenter.longitude);
    }
  }
  if (myLocationSvgEl) {
    myLocationSvgEl.style.fill = visible ? 'var(--mp-brand, #86007D)' : 'var(--mp-muted, #475569)';
  }
});

watch(() => props.bottomPadding, (newPad) => {
  if (!map.value || typeof map.value.setOptions !== 'function') return;
  const padBottom = Math.max(0, Number(newPad) || 0);
  try {
    map.value.setOptions({ padding: { bottom: padBottom } });
  } catch {}
});

const createMyLocationControl = (mapInstance, googleMaps) => {
  const controlDiv = document.createElement('div');
  controlDiv.className = 'multei-my-location-control';
  controlDiv.style.margin = '10px 10px 12px';

  const controlButton = document.createElement('button');
  controlButton.type = 'button';
  controlButton.title = 'Centralizar na minha localização';
  controlButton.setAttribute('aria-label', 'Centralizar na minha localização');
  controlButton.setAttribute('aria-busy', 'false');
  controlButton.style.backgroundColor = 'var(--mp-surface, #ffffff)';
  controlButton.style.border = '1px solid var(--mp-border, #cbd5e1)';
  controlButton.style.borderRadius = '9999px';
  controlButton.style.boxShadow = '0 4px 14px rgba(15, 23, 42, 0.22)';
  controlButton.style.cursor = 'pointer';
  controlButton.style.width = '44px';
  controlButton.style.height = '44px';
  controlButton.style.padding = '0';
  controlButton.style.display = 'flex';
  controlButton.style.alignItems = 'center';
  controlButton.style.justifyContent = 'center';
  controlButton.style.transition = 'background-color 0.15s ease, opacity 0.15s ease';

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.fill = props.showUserLocationDot ? 'var(--mp-brand, #86007D)' : 'var(--mp-muted, #475569)';
  svg.style.transition = 'fill 0.2s ease';
  myLocationSvgEl = svg;

  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute(
    'd',
    'M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0 0 13 3.06V1h-2v2.06A8.994 8.994 0 0 0 3.06 11H1v2h2.06A8.994 8.994 0 0 0 11 20.94V23h2v-2.06A8.994 8.994 0 0 0 20.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z'
  );
  svg.appendChild(path);
  controlButton.appendChild(svg);
  controlDiv.appendChild(controlButton);

  controlButton.addEventListener('mouseenter', () => {
    if (!controlButton.disabled) {
      controlButton.style.backgroundColor = 'var(--mp-surface-alt, #f8fafc)';
    }
  });
  controlButton.addEventListener('mouseleave', () => {
    controlButton.style.backgroundColor = 'var(--mp-surface, #ffffff)';
  });

  let isLocating = false;
  controlButton.addEventListener('click', async () => {
    if (isLocating) return;
    isLocating = true;
    controlButton.disabled = true;
    controlButton.setAttribute('aria-busy', 'true');
    controlButton.style.opacity = '0.7';
    controlButton.title = 'Obtendo sua localização...';
    myLocationStatus.value = 'Obtendo sua localização...';
    svg.style.fill = 'var(--mp-brand, #86007D)';
    try {
      const coords = await requestUserLocation();
      svg.style.fill = 'var(--mp-brand, #86007D)';
      controlButton.title = 'Centralizar na minha localização';
      myLocationStatus.value = 'Mapa centralizado na sua localização.';

      updateUserLocationDot(coords.latitude, coords.longitude);

      mapInstance.panTo({ lat: coords.latitude, lng: coords.longitude });
      if ((mapInstance.getZoom() || 0) < 16) {
        mapInstance.setZoom(16);
      }

      if (props.pinLocation) {
        emit('pinLocationChange', { latitude: coords.latitude, longitude: coords.longitude });
      }
      emit('userLocationFound', { latitude: coords.latitude, longitude: coords.longitude });
    } catch (err) {
      svg.style.fill = 'var(--mp-danger-bg, #b91c1c)';
      controlButton.title = 'Não foi possível obter sua localização. Toque para tentar novamente.';
      myLocationStatus.value = 'Não foi possível obter sua localização. Verifique a permissão de GPS.';
      console.warn('[MapDisplay] Não foi possível obter GPS pelo botão Minha Localização:', err?.message || err);
      // Permite que a página exiba instruções de como liberar a localização (ex.: permissão negada)
      emit('userLocationError', { code: Number(err?.code) || 0 });
    } finally {
      isLocating = false;
      controlButton.disabled = false;
      controlButton.setAttribute('aria-busy', 'false');
      controlButton.style.opacity = '1';
    }
  });

  mapInstance.controls[googleMaps.ControlPosition.RIGHT_BOTTOM].push(controlDiv);
};

const isValidCoord = (lat, lng) => {
  const nLat = Number(lat);
  const nLng = Number(lng);
  return Number.isFinite(nLat) && Number.isFinite(nLng) && nLat >= -90 && nLat <= 90 && nLng >= -180 && nLng <= 180;
};

const initMap = () => {
  if (!mapContainer.value || map.value || !window.google?.maps) {
    return;
  }

  try {
    const googleMaps = window.google.maps;
    const rawLat = props.pinLocation?.latitude ?? props.initialCenter?.latitude ?? -23.55052;
    const rawLng = props.pinLocation?.longitude ?? props.initialCenter?.longitude ?? -46.633308;
    const center = isValidCoord(rawLat, rawLng)
      ? { lat: Number(rawLat), lng: Number(rawLng) }
      : { lat: -23.55052, lng: -46.633308 };

    isDarkTheme.value = readIsDarkTheme();
    const initialBottomPad = Math.max(0, Number(props.bottomPadding) || 0);
    map.value = markRaw(new googleMaps.Map(mapContainer.value, {
      center,
      zoom: props.pinLocation ? 17 : props.initialZoom,
      disableDefaultUI: false,
      zoomControl: true,
      streetViewControl: false,
      mapTypeControl: false,
      gestureHandling: 'greedy',
      backgroundColor: isDarkTheme.value ? '#0f172a' : '#e5e7eb',
      styles: isDarkTheme.value ? DARK_MAP_STYLES : [],
      ...(initialBottomPad > 0 ? { padding: { bottom: initialBottomPad } } : {})
    }));

    createMyLocationControl(map.value, googleMaps);

    const isDefaultSP = Math.abs(center.lat - (-23.55052)) < 0.0001 && Math.abs(center.lng - (-46.633308)) < 0.0001;
    // Centros vindos de busca/link compartilhado/visão geral não representam a posição do usuário
    if (!isDefaultSP && !props.pinLocation && !props.initialCenter?.isSearchResult) {
      updateUserLocationDot(center.lat, center.lng);
    }

    if (clustererLib?.MarkerClusterer && !props.pinLocation) {
      const clusterOptions = {
        map: map.value,
        markers: [],
        onClusterClick: (event, cluster, mapInstance) => {
          if (!cluster || !mapInstance) return;
          const currentZoom = mapInstance.getZoom() || 14;
          const clusterMarkers = cluster.markers || [];

          // Se já estamos em zoom de bairro (13+) ou se é um grupo de até 8 ocorrências,
          // aproxima direto para o nível de rua (zoom 16+) onde todos os pins se desdobram individualmente
          if (currentZoom >= 13 || clusterMarkers.length <= 8) {
            mapInstance.setCenter(cluster.position);
            mapInstance.setZoom(Math.max(currentZoom + 2, 16));
            return;
          }

          const bounds = cluster.bounds;
          if (bounds) {
            mapInstance.fitBounds(bounds);
            setTimeout(() => {
              if (mapInstance.getZoom() <= currentZoom) {
                mapInstance.setZoom(currentZoom + 2);
              }
            }, 150);
          } else {
            mapInstance.setCenter(cluster.position);
            mapInstance.setZoom(currentZoom + 2);
          }
        }
      };

      if (clustererLib.SuperClusterAlgorithm) {
        clusterOptions.algorithm = new clustererLib.SuperClusterAlgorithm({
          maxZoom: 14, // A partir do zoom 15 desativa totalmente agrupamentos para mostrar pins individuais
          radius: 35
        });
      }

      clusterer.value = markRaw(new clustererLib.MarkerClusterer(clusterOptions));
    }

    if (zoomListenerRef) {
      zoomListenerRef.remove();
      zoomListenerRef = null;
    }
    zoomListenerRef = map.value.addListener('zoom_changed', () => {
      updateSpiderGraphicsVisibility();
      emitVisibleBounds();
    });

    if (boundsListenerRef) {
      boundsListenerRef.remove();
      boundsListenerRef = null;
    }
    boundsListenerRef = map.value.addListener('idle', () => {
      if (clusterer.value && typeof clusterer.value.render === 'function') {
        try {
          clusterer.value.render();
        } catch {}
      }
      emitVisibleBounds();
    });

    setupPinListeners();
    if (props.pinLocation) {
      isInitialPanDone = true;
    }

    mapError.value = null;
    updateMarkers();

    setTimeout(() => {
      if (map.value && window.google?.maps) {
        window.google.maps.event.trigger(map.value, 'resize');
      }
    }, 150);

    setTimeout(() => {
      if (map.value && window.google?.maps) {
        window.google.maps.event.trigger(map.value, 'resize');
      }
    }, 400);
  } catch (error) {
    console.error('[MapDisplay] Falha ao inicializar Google Map:', error);
    mapError.value = 'Não foi possível carregar o mapa agora.';
  }
};

/**
 * Desdobra marcadores (efeito spiderfy) que possuem coordenadas idênticas ou muito próximas (< 15 metros).
 * A partir do zoom 15, os marcadores se separam em círculo com linhas visuais conectando ao ponto original.
 */
const getCoordsWithSpiderOffset = (incidents) => {
  if (!incidents || incidents.length === 0) return { positions: [], multiGroups: [] };

  const groups = [];
  const processed = new Set();

  for (let i = 0; i < incidents.length; i++) {
    if (processed.has(i)) continue;
    const group = [i];
    processed.add(i);
    for (let j = i + 1; j < incidents.length; j++) {
      if (processed.has(j)) continue;
      const dLat = (incidents[j].latitude - incidents[i].latitude) * 111320;
      const dLng = (incidents[j].longitude - incidents[i].longitude) * (111320 * Math.cos(incidents[i].latitude * Math.PI / 180));
      const distMeters = Math.sqrt(dLat * dLat + dLng * dLng);
      // Qualquer ponto dentro de 15 metros é agrupado para desdobramento
      if (distMeters < 15) {
        group.push(j);
        processed.add(j);
      }
    }
    groups.push(group);
  }

  const positions = new Array(incidents.length);
  const multiGroups = [];

  for (const group of groups) {
    if (group.length === 1) {
      const idx = group[0];
      positions[idx] = {
        lat: incidents[idx].latitude,
        lng: incidents[idx].longitude,
        isDispersed: false
      };
    } else {
      let centerLat = 0;
      let centerLng = 0;
      for (const idx of group) {
        centerLat += incidents[idx].latitude;
        centerLng += incidents[idx].longitude;
      }
      centerLat /= group.length;
      centerLng /= group.length;

      const count = group.length;
      // Raio em metros: garante separação visual nítida (~40px) no zoom de rua sem afastar do local real
      const radiusMeters = Math.min(18 + count * 2.5, 36);

      multiGroups.push({
        center: { lat: centerLat, lng: centerLng },
        indices: group
      });

      for (let k = 0; k < count; k++) {
        const idx = group[k];
        // Distribuição simétrica em leque circular começando pelo topo (-PI/2)
        const angle = (2 * Math.PI * k) / count - (Math.PI / 2);
        const latOffset = (radiusMeters * Math.cos(angle)) / 111320;
        const lngOffset = (radiusMeters * Math.sin(angle)) / (111320 * Math.cos(centerLat * Math.PI / 180));
        positions[idx] = {
          lat: Number((centerLat + latOffset).toFixed(6)),
          lng: Number((centerLng + lngOffset).toFixed(6)),
          originLat: centerLat,
          originLng: centerLng,
          isDispersed: true
        };
      }
    }
  }

  return { positions, multiGroups };
};

// ---------------------------------------------------------------------------
// Destaque de pino (`highlightIncidentId`)
// ---------------------------------------------------------------------------
const HIGHLIGHT_PIN_COLOR = '#e11d48';
let highlightPulseOverlay = null;
let lastCenteredHighlightId = '';

const clearHighlightPulse = () => {
  if (highlightPulseOverlay) {
    try {
      highlightPulseOverlay.setMap(null);
    } catch {}
    highlightPulseOverlay = null;
  }
};

const prefersReducedMotion = () => {
  try {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
  } catch {
    return false;
  }
};

/** Anel pulsante sob o pino destacado (OverlayView com elemento criado via DOM, sem innerHTML). */
const showHighlightPulse = (googleMaps, position) => {
  clearHighlightPulse();
  if (!map.value || !googleMaps?.OverlayView) return;

  class HighlightPulseOverlay extends googleMaps.OverlayView {
    constructor(pos) {
      super();
      this.pos = pos;
      this.div = null;
    }
    onAdd() {
      const div = document.createElement('div');
      div.className = prefersReducedMotion()
        ? 'multei-highlight-pulse multei-highlight-pulse--static'
        : 'multei-highlight-pulse';
      div.setAttribute('aria-hidden', 'true');
      this.div = div;
      const panes = this.getPanes();
      panes?.overlayLayer?.appendChild(div);
    }
    draw() {
      const projection = this.getProjection();
      if (!projection || !this.div) return;
      const point = projection.fromLatLngToDivPixel(new googleMaps.LatLng(this.pos.lat, this.pos.lng));
      if (!point) return;
      this.div.style.left = `${point.x}px`;
      this.div.style.top = `${point.y}px`;
    }
    onRemove() {
      if (this.div) {
        this.div.remove();
        this.div = null;
      }
    }
  }

  try {
    highlightPulseOverlay = new HighlightPulseOverlay(position);
    highlightPulseOverlay.setMap(map.value);
  } catch {
    highlightPulseOverlay = null;
  }
};

const buildHighlightPinIcon = (googleMaps, rawCount) => {
  const count = Math.max(1, Number(rawCount) || 1);
  const labelText = count >= 100 ? '+99' : String(count);
  const inner =
    count > 1
      ? `<text x="24" y="19.5" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="${count >= 100 ? 10.5 : 13}" fill="${HIGHLIGHT_PIN_COLOR}">${labelText}</text>`
      : `<circle cx="24" cy="19.5" r="4.6" fill="${HIGHLIGHT_PIN_COLOR}"/>`;
  return {
    url:
      'data:image/svg+xml;charset=UTF-8,' +
      encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 62" width="48" height="62">
          <defs>
            <filter id="pin-shadow-hl" x="-25%" y="-15%" width="150%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.6" flood-color="#000000" flood-opacity="0.45"/>
            </filter>
          </defs>
          <ellipse cx="24" cy="59.5" rx="7" ry="2.2" fill="#000000" opacity="0.3"/>
          <path d="M24 1.5C11.6 1.5 1.5 11.6 1.5 24c0 15.6 19.6 33.8 20.8 34.9.9.8 2.5.8 3.4 0C26.9 57.8 46.5 39.6 46.5 24 46.5 11.6 36.4 1.5 24 1.5z" fill="${HIGHLIGHT_PIN_COLOR}" stroke="#ffffff" stroke-width="3" filter="url(#pin-shadow-hl)"/>
          <circle cx="24" cy="19.5" r="11" fill="#ffffff"/>
          ${inner}
        </svg>
      `),
    scaledSize: new googleMaps.Size(48, 62),
    anchor: new googleMaps.Point(24, 59)
  };
};

const incidentMatchesHighlight = (incident, groupList, targetId) => {
  if (!targetId) return false;
  if (String(incident?.id ?? '') === targetId) return true;
  return groupList.some((item) => String(item?.id ?? '') === targetId);
};

const updateMarkers = () => {
  if (!map.value || !window.google?.maps) return;
  const googleMaps = window.google.maps;

  // Remove e desvincula todos os marcadores anteriores do mapa
  if (activeMarkers.length > 0) {
    activeMarkers.forEach((marker) => {
      marker.setMap(null);
      if (googleMaps.event) {
        googleMaps.event.clearInstanceListeners(marker);
      }
    });
    activeMarkers = [];
  }

  clearSpiderGraphics();
  clearHighlightPulse();

  if (clusterer.value) {
    clusterer.value.clearMarkers(true);
  }

  const incidents = (props.incidents || []).filter(inc => isValidCoord(inc?.latitude, inc?.longitude));
  const { positions, multiGroups } = getCoordsWithSpiderOffset(incidents);

  const currentZoom = map.value?.getZoom() || 15;
  const showSpider = currentZoom >= 15;

  const isIncidentResolved = (inc) =>
    Boolean(
      inc?.resolvido === true ||
        String(inc?.resolvido).toLowerCase() === 'true' ||
        String(inc?.status_resolucao || '').toLowerCase() === 'resolvido' ||
        (inc?.foto_resolucao && String(inc?.status_resolucao || '').toLowerCase() !== 'em_validacao')
    );

  const pinIconCache = new Map();

  const buildPinIcon = (variant, rawCount) => {
    const count = Math.max(1, Number(rawCount) || 1);
    const sizeTier = count === 1 ? 'single' : count >= 100 ? 'plus99' : 'twoDigit';
    const labelText = count >= 100 ? '+99' : String(count);
    const cacheKey = `${variant}_${sizeTier}_${labelText}`;

    if (pinIconCache.has(cacheKey)) {
      return pinIconCache.get(cacheKey);
    }

    const fillColor =
      variant === 'resolvido' ? '#166534' : variant === 'urbana' ? '#854d0e' : '#86007D';
    const textColor =
      variant === 'resolvido' ? '#14532d' : variant === 'urbana' ? '#713f12' : '#86007D';

    let iconObj;

    if (sizeTier === 'single') {
      // Tamanho 1: 1 ocorrência (32x42, apenas o ícone vetorial centralizado — F37)
      const innerGraphic =
        variant === 'resolvido'
          ? `<path d="M12.2 14.3l2.5 2.5 5.3-5.4" fill="none" stroke="#166534" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
          : variant === 'urbana'
            ? `<g transform="translate(10.5, 8.6) scale(0.46)" fill="none" stroke="#854d0e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <circle cx="12" cy="17" r="1" fill="#854d0e" stroke="none"/>
              </g>`
            : `<g transform="translate(10.5, 8.5) scale(0.46)" fill="#86007D">
                <circle cx="12" cy="4" r="2.2"/>
                <path d="M19 13v-2c-1.54.02-3.09-.75-4.07-1.83l-1.29-1.43c-.38-.42-.93-.68-1.53-.74H12c-.35-.04-.71.04-1.04.22-.64.35-1.06 1.01-1.06 1.78V15c0 .55.45 1 1 1s1-.45 1-1v-4.1l1.6 1.6c.33.33.75.52 1.2.55v4.95c0 1.1.9 2 2 2h3c.55 0 1-.45 1-1s-.45-1-1-1h-3v-4.9z"/>
                <path d="M10.8 11.2c-.5.7-.8 1.5-.8 2.4 0 2.2 1.8 4 4 4 .9 0 1.7-.3 2.4-.8l1.5 1.5c-1.1.8-2.4 1.3-3.9 1.3-3.3 0-6-2.7-6-6 0-1.5.5-2.8 1.3-3.9l1.5 1.5z"/>
              </g>`;

      iconObj = {
        url:
          'data:image/svg+xml;charset=UTF-8,' +
          encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 42" width="32" height="42">
              <defs>
                <filter id="pin-shadow-s1" x="-20%" y="-10%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.35"/>
                </filter>
              </defs>
              <ellipse cx="16" cy="40" rx="4.5" ry="1.5" fill="#000000" opacity="0.25"/>
              <path d="M16 1C8.82 1 3 6.82 3 14c0 9.5 11.8 23 12.3 23.6.4.4 1 .4 1.4 0C17.2 37 29 23.5 29 14 29 6.82 23.18 1 16 1z" fill="${fillColor}" stroke="#ffffff" stroke-width="1.8" filter="url(#pin-shadow-s1)"/>
              <circle cx="16" cy="14" r="7.8" fill="#ffffff"/>
              ${innerGraphic}
            </svg>
          `),
        scaledSize: new googleMaps.Size(32, 42),
        anchor: new googleMaps.Point(16, 40)
      };
    } else if (sizeTier === 'twoDigit') {
      // Tamanho 2: 2 a 99 ocorrências (52x50, número antes do ícone vetorial — F37)
      const innerGraphic =
        variant === 'resolvido'
          ? `<path d="M32.2 18.3l2.6 2.6 5.5-5.6" fill="none" stroke="#166534" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>`
          : variant === 'urbana'
            ? `<g transform="translate(30.9, 12.6) scale(0.47)" fill="none" stroke="#854d0e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <circle cx="12" cy="17" r="1" fill="#854d0e" stroke="none"/>
              </g>`
            : `<g transform="translate(30.8, 12.2) scale(0.47)" fill="#86007D">
                <circle cx="12" cy="4" r="2.2"/>
                <path d="M19 13v-2c-1.54.02-3.09-.75-4.07-1.83l-1.29-1.43c-.38-.42-.93-.68-1.53-.74H12c-.35-.04-.71.04-1.04.22-.64.35-1.06 1.01-1.06 1.78V15c0 .55.45 1 1 1s1-.45 1-1v-4.1l1.6 1.6c.33.33.75.52 1.2.55v4.95c0 1.1.9 2 2 2h3c.55 0 1-.45 1-1s-.45-1-1-1h-3v-4.9z"/>
                <path d="M10.8 11.2c-.5.7-.8 1.5-.8 2.4 0 2.2 1.8 4 4 4 .9 0 1.7-.3 2.4-.8l1.5 1.5c-1.1.8-2.4 1.3-3.9 1.3-3.3 0-6-2.7-6-6 0-1.5.5-2.8 1.3-3.9l1.5 1.5z"/>
              </g>`;

      iconObj = {
        url:
          'data:image/svg+xml;charset=UTF-8,' +
          encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 50" width="52" height="50">
              <defs>
                <filter id="pin-shadow-s2" x="-20%" y="-10%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#000000" flood-opacity="0.38"/>
                </filter>
              </defs>
              <ellipse cx="26" cy="47.5" rx="7" ry="2" fill="#000000" opacity="0.28"/>
              <path d="M19 2 H33 A16 16 0 0 1 49 18 C49 26.5 43.2 33.2 33.5 34.8 L27.3 45.2 C26.7 46.2 25.3 46.2 24.7 45.2 L18.5 34.8 C8.8 33.2 3 26.5 3 18 A16 16 0 0 1 19 2 Z" fill="${fillColor}" stroke="#ffffff" stroke-width="2" filter="url(#pin-shadow-s2)"/>
              <rect x="7" y="6.5" width="38" height="23" rx="11.5" fill="#ffffff"/>
              <text x="18.2" y="18.4" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="12.5" fill="${textColor}">${labelText}</text>
              <line x1="28.5" y1="10.5" x2="28.5" y2="25.5" stroke="${fillColor}" stroke-opacity="0.22" stroke-width="1.2" stroke-linecap="round"/>
              ${innerGraphic}
            </svg>
          `),
        scaledSize: new googleMaps.Size(52, 50),
        anchor: new googleMaps.Point(26, 47)
      };
    } else {
      // Tamanho 3: 100+ ocorrências (66x58, exibe "+99" antes do ícone vetorial — F37)
      const innerGraphic =
        variant === 'resolvido'
          ? `<path d="M43 20.5l3.2 3.2 6.5-6.6" fill="none" stroke="#166534" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>`
          : variant === 'urbana'
            ? `<g transform="translate(41.5, 13.7) scale(0.55)" fill="none" stroke="#854d0e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <circle cx="12" cy="17" r="1" fill="#854d0e" stroke="none"/>
              </g>`
            : `<g transform="translate(41.2, 13.2) scale(0.55)" fill="#86007D">
                <circle cx="12" cy="4" r="2.2"/>
                <path d="M19 13v-2c-1.54.02-3.09-.75-4.07-1.83l-1.29-1.43c-.38-.42-.93-.68-1.53-.74H12c-.35-.04-.71.04-1.04.22-.64.35-1.06 1.01-1.06 1.78V15c0 .55.45 1 1 1s1-.45 1-1v-4.1l1.6 1.6c.33.33.75.52 1.2.55v4.95c0 1.1.9 2 2 2h3c.55 0 1-.45 1-1s-.45-1-1-1h-3v-4.9z"/>
                <path d="M10.8 11.2c-.5.7-.8 1.5-.8 2.4 0 2.2 1.8 4 4 4 .9 0 1.7-.3 2.4-.8l1.5 1.5c-1.1.8-2.4 1.3-3.9 1.3-3.3 0-6-2.7-6-6 0-1.5.5-2.8 1.3-3.9l1.5 1.5z"/>
              </g>`;

      iconObj = {
        url:
          'data:image/svg+xml;charset=UTF-8,' +
          encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 58" width="66" height="58">
              <defs>
                <filter id="pin-shadow-s3" x="-20%" y="-10%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.42"/>
                </filter>
              </defs>
              <ellipse cx="33" cy="55" rx="9" ry="2.4" fill="#000000" opacity="0.3"/>
              <path d="M22 2 H44 A19 19 0 0 1 63 21 C63 30.8 56.2 38.5 42 40.2 L34.6 52.6 C33.9 53.8 32.1 53.8 31.4 52.6 L24 40.2 C9.8 38.5 3 30.8 3 21 A19 19 0 0 1 22 2 Z" fill="${fillColor}" stroke="#ffffff" stroke-width="2.2" filter="url(#pin-shadow-s3)"/>
              <rect x="7.5" y="6.5" width="51" height="27" rx="13.5" fill="#ffffff"/>
              <text x="23" y="20.4" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="13.2" fill="${textColor}">+99</text>
              <line x1="38" y1="11" x2="38" y2="29" stroke="${fillColor}" stroke-opacity="0.22" stroke-width="1.4" stroke-linecap="round"/>
              ${innerGraphic}
            </svg>
          `),
        scaledSize: new googleMaps.Size(66, 58),
        anchor: new googleMaps.Point(33, 55)
      };
    }

    pinIconCache.set(cacheKey, iconObj);
    return iconObj;
  };

  // Desenha os pontos de ancoragem e linhas conectoras de desdobramento (spiderfy)
  multiGroups.forEach(group => {
    const isAllResolved = group.indices.every(idx => isIncidentResolved(incidents[idx]));
    const isAllUrbana = group.indices.every(
      idx => String(incidents[idx]?.natureza || '').trim().toLowerCase() === 'urbana'
    );
    const groupColor = isAllResolved ? '#16a34a' : isAllUrbana ? '#ca8a04' : '#86007D';

    const anchorDot = new googleMaps.Circle({
      center: group.center,
      radius: 2,
      fillColor: groupColor,
      fillOpacity: 0.85,
      strokeColor: '#ffffff',
      strokeWeight: 2,
      map: showSpider ? map.value : null,
      zIndex: 10
    });
    activeSpiderDots.push(anchorDot);

    group.indices.forEach(idx => {
      const pos = positions[idx];
      if (pos) {
        const inc = incidents[idx];
        const isResolved = isIncidentResolved(inc);
        const isUrbana = String(inc?.natureza || '').trim().toLowerCase() === 'urbana';
        const line = new googleMaps.Polyline({
          path: [
            group.center,
            { lat: pos.lat, lng: pos.lng }
          ],
          strokeColor: isResolved ? '#16a34a' : isUrbana ? '#ca8a04' : '#86007D',
          strokeOpacity: 0.8,
          strokeWeight: 2,
          map: showSpider ? map.value : null,
          zIndex: 9
        });
        activeSpiderLines.push(line);
      }
    });
  });

  const highlightId = String(props.highlightIncidentId || '').trim();
  let highlightedPosition = null;
  const clusteredMarkers = [];

  const newMarkers = incidents.map((incident, index) => {
    const pos = positions[index] || { lat: incident.latitude, lng: incident.longitude };
    const groupList = Array.isArray(incident?.groupItems) && incident.groupItems.length > 0
      ? incident.groupItems
      : [incident];
    const groupCount = Math.max(
      1,
      Number(incident?.displayGroupCount ?? incident?.groupCount ?? groupList.length ?? 1)
    );
    const isResolved = groupList.every((item) => isIncidentResolved(item));
    const natureza = String(incident?.natureza || 'infracao_veicular').trim().toLowerCase();
    const variant = isResolved ? 'resolvido' : natureza === 'urbana' ? 'urbana' : 'pcd';
    const isHighlighted = !highlightedPosition && incidentMatchesHighlight(incident, groupList, highlightId);
    const pinIcon = isHighlighted ? buildHighlightPinIcon(googleMaps, groupCount) : buildPinIcon(variant, groupCount);

    const baseLocationTitle =
      incident.description ||
      (incident.cidade
        ? `${incident.cidade} - ${incident.estado}`
        : `Ocorrência registrada em ${new Date(incident.timestamp).toLocaleTimeString('pt-BR')}`);
    const resolvedSuffix = incident.cidade ? ` • ${incident.cidade}` : '';
    const markerTitle =
      groupCount > 1
        ? `${groupCount > 99 ? '+99' : groupCount} ocorrências agrupadas neste endereço • ${baseLocationTitle}`
        : isResolved
          ? `Problema de acesso urbano resolvido${resolvedSuffix}`
          : baseLocationTitle;

    const marker = markRaw(new googleMaps.Marker({
      position: { lat: pos.lat, lng: pos.lng },
      title: isHighlighted ? `Ocorrência selecionada • ${markerTitle}` : markerTitle,
      icon: pinIcon,
      zIndex: isHighlighted
        ? (Number(googleMaps.Marker?.MAX_ZINDEX) || 1000000) + 1
        : groupCount >= 100 ? 300 : groupCount > 1 ? 200 + Math.min(groupCount, 99) : 100,
      // O pino destacado nunca entra no agrupador, para não ficar escondido dentro de um cluster
      map: clusterer.value && !isHighlighted ? null : map.value
    }));

    if (isHighlighted) {
      highlightedPosition = { lat: pos.lat, lng: pos.lng };
    } else {
      clusteredMarkers.push(marker);
    }

    marker.addListener('click', () => {
      emit('markerClick', incident);
    });

    return marker;
  });

  activeMarkers = newMarkers;

  if (clusterer.value) {
    clusterer.value.addMarkers(clusteredMarkers);
  }

  if (highlightedPosition) {
    showHighlightPulse(googleMaps, highlightedPosition);
    if (lastCenteredHighlightId !== highlightId && !props.pinLocation) {
      lastCenteredHighlightId = highlightId;
      map.value.panTo(highlightedPosition);
      if ((map.value.getZoom() || 0) < 16) {
        map.value.setZoom(16);
      }
    }
  }

  emitVisibleBounds();
};

// Observar pinLocation para modo de marcação
watch(() => props.pinLocation, (newPin) => {
  if (!map.value) return;

  if (!listenerRef) {
    setupPinListeners();
  }

  if (newPin) {
    if (!isInitialPanDone) {
      map.value.panTo({ lat: newPin.latitude, lng: newPin.longitude });
      if ((map.value.getZoom() || 0) < 16) {
        map.value.setZoom(16);
      }
      isInitialPanDone = true;
    }
  } else {
    isInitialPanDone = false;
  }
}, { deep: true, immediate: true });

watch(() => props.isMapApiLoaded, (loaded) => {
  if (loaded) {
    isApiLoaded.value = true;
    initMap();
  }
});

watch(() => props.initialCenter, (newCenter) => {
  if (map.value && newCenter && !props.pinLocation) {
    const targetLatLng = { lat: Number(newCenter.latitude), lng: Number(newCenter.longitude) };
    map.value.setCenter(targetLatLng);
    if (typeof newCenter.zoom === 'number') {
      map.value.setZoom(newCenter.zoom);
    } else if ((map.value.getZoom() || 0) < props.initialZoom) {
      map.value.setZoom(props.initialZoom);
    }
    const isDefaultSP = Math.abs(newCenter.latitude - (-23.55052)) < 0.0001 && Math.abs(newCenter.longitude - (-46.633308)) < 0.0001;
    if (!isDefaultSP && !newCenter.isSearchResult) {
      updateUserLocationDot(newCenter.latitude, newCenter.longitude);
    }
    if (clusterer.value && typeof clusterer.value.render === 'function') {
      try {
        clusterer.value.render();
      } catch {}
    }
    emitVisibleBounds();
  }
}, { deep: true });

watch(() => props.anchorLocation, () => {
  updateRadiusBoundaryCircle();
}, { deep: true });

watch(() => props.incidents, () => {
  updateMarkers();
}, { deep: true });

watch(() => props.highlightIncidentId, (newId) => {
  if (!newId) {
    lastCenteredHighlightId = '';
  }
  updateMarkers();
});

const retryLoadMap = async () => {
  if (isRetryingMap.value) return;
  isRetryingMap.value = true;
  mapError.value = null;
  if (typeof window !== 'undefined') {
    window.__googleMapsLoaderPromise = null;
  }
  try {
    await Promise.all([loadGoogleMapsScript(), loadClustererScript()]);
    initMap();
  } catch (e) {
    console.error('[MapDisplay] Falha ao tentar recarregar mapa:', e);
    if (!mapError.value) {
      mapError.value = 'Não foi possível carregar o mapa agora.';
    }
  } finally {
    isRetryingMap.value = false;
  }
};

const centerOnCoords = (latitude, longitude, zoom = 16) => {
  if (!map.value || !isValidCoord(latitude, longitude)) return;
  map.value.panTo({ lat: Number(latitude), lng: Number(longitude) });
  if (typeof zoom === 'number' && (map.value.getZoom() || 0) < zoom) {
    map.value.setZoom(zoom);
  }
};

defineExpose({ centerOnCoords });

onMounted(async () => {
  isDarkTheme.value = readIsDarkTheme();
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    themeObserver = new MutationObserver(() => {
      isDarkTheme.value = readIsDarkTheme();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  authFailureHandler = () => {
    console.error('[MapDisplay] Google Maps authentication failure (gmp-auth-failure).');
    mapError.value = 'O serviço de mapa está temporariamente indisponível.';
  };
  window.addEventListener('gmp-auth-failure', authFailureHandler);

  try {
    await Promise.all([loadGoogleMapsScript(), loadClustererScript()]);
    initMap();
  } catch (e) {
    console.error('[MapDisplay] Falha ao inicializar mapa:', e);
  }
});

onBeforeUnmount(() => {
  if (themeObserver) {
    themeObserver.disconnect();
    themeObserver = null;
  }
  if (authFailureHandler && typeof window !== 'undefined') {
    window.removeEventListener('gmp-auth-failure', authFailureHandler);
    authFailureHandler = null;
  }
  if (activeMarkers.length > 0) {
    activeMarkers.forEach((marker) => {
      marker.setMap(null);
    });
    activeMarkers = [];
  }
  if (userLocationMarker) {
    userLocationMarker.setMap(null);
    userLocationMarker = null;
  }
  if (userLocationHalo) {
    userLocationHalo.setMap(null);
    userLocationHalo = null;
  }
  if (radiusBoundaryCircle) {
    radiusBoundaryCircle.setMap(null);
    radiusBoundaryCircle = null;
  }
  clearSpiderGraphics();
  clearHighlightPulse();
  if (listenerRef) {
    listenerRef.remove();
    listenerRef = null;
  }
  if (dragendListenerRef) {
    dragendListenerRef.remove();
    dragendListenerRef = null;
  }
  if (clickListenerRef) {
    clickListenerRef.remove();
    clickListenerRef = null;
  }
  if (zoomListenerRef) {
    zoomListenerRef.remove();
    zoomListenerRef = null;
  }
  if (boundsListenerRef) {
    boundsListenerRef.remove();
    boundsListenerRef = null;
  }
});
</script>

<style scoped>
.map-display-wrapper {
  position: relative;
  isolation: isolate;
  width: 100%;
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid var(--mp-border, rgba(0, 0, 0, 0.12));
  box-shadow: var(--mp-shadow-sm, 0 4px 16px rgba(0, 0, 0, 0.08));
  background: var(--mp-bg, #f1f5f9);
}

.map-loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--mp-surface-alt, #f8fafc);
  z-index: 50;
}

.map-loading-text {
  margin-top: 1rem;
  font-size: 0.95rem;
  color: var(--mp-muted, #475569);
  font-weight: 500;
}

.map-error-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--mp-danger-tint, #fef2f2);
  padding: 1.5rem;
  text-align: center;
  z-index: 50;
}

.map-error-icon {
  width: 48px;
  height: 48px;
  color: var(--mp-danger-bg, #b91c1c);
  margin-bottom: 0.75rem;
}

.map-error-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--mp-danger-ink, #991b1b);
  margin: 0 0 0.5rem;
}

.map-error-desc {
  font-size: 0.92rem;
  color: var(--mp-fg, #0f172a);
  max-width: 380px;
  line-height: 1.5;
  margin: 0;
}

.map-error-sub {
  font-size: 0.84rem;
  color: var(--mp-muted, #475569);
  margin: 0.5rem 0 1rem;
}

.map-error-retry {
  min-height: 44px;
  padding: 0 1.25rem;
  border-radius: 9999px;
  border: 0;
  background: var(--mp-brand, #86007D);
  color: var(--mp-brand-fg, #ffffff);
  font-weight: 700;
  font-size: 0.92rem;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.map-error-retry:hover:not(:disabled) {
  background: var(--mp-brand-hover, #6a0063);
}

.map-error-retry:disabled {
  opacity: 0.65;
  cursor: wait;
}

.map-canvas-element {
  width: 100%;
  height: 100%;
}

/* Mantém zoom, tela cheia e "Minha localização" acima da barra inferior (Registrar / Dúvidas?) */
.map-display-wrapper :deep(.gm-bundled-control-on-bottom),
.map-display-wrapper :deep(.multei-my-location-control),
.map-display-wrapper :deep(.gm-fullscreen-control) {
  translate: 0 calc(-1 * var(--mp-map-bottom-pad, 0px));
  transition: translate 0.2s ease;
}

.map-display-wrapper :deep(.gm-bundled-control-on-bottom .gm-fullscreen-control),
.map-display-wrapper :deep(.gm-bundled-control-on-bottom .multei-my-location-control) {
  translate: none;
}

.map-display-wrapper.is-dark-theme {
  background: #0f172a;
  color-scheme: dark;
}

/* Pino Vermelho Centralizado (isolado dentro de .map-display-wrapper — F67) */
.map-center-pin {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -100%);
  pointer-events: none;
  z-index: 25;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
}

.pin-marker {
  transform-origin: bottom center;
  animation: pinDrop 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  align-items: center;
  justify-content: center;
}

.pin-svg {
  display: block;
}

.pin-ground-shadow {
  width: 14px;
  height: 5px;
  background: rgba(0, 0, 0, 0.4);
  border-radius: 50%;
  margin-top: -3px;
  filter: blur(1.5px);
}

@keyframes pinDrop {
  0% {
    transform: translateY(-16px) scale(0.94);
    opacity: 0;
  }
  100% {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pin-marker {
    animation: none;
  }

  .map-display-wrapper :deep(.gm-bundled-control-on-bottom),
  .map-display-wrapper :deep(.multei-my-location-control),
  .map-display-wrapper :deep(.gm-fullscreen-control) {
    transition: none;
  }
}
</style>

<style>
/* Controles nativos do Google Maps no tema escuro (sem :global() para evitar truncamento no Vite 8 / LightningCSS) */
.map-display-wrapper.is-dark-theme .gm-bundled-control .gmnoprint > div,
.map-display-wrapper.is-dark-theme .gm-fullscreen-control {
  background-color: #161d2d !important;
  border: 1px solid #33415c !important;
}

.map-display-wrapper.is-dark-theme .gm-bundled-control .gm-control-active > img,
.map-display-wrapper.is-dark-theme .gm-fullscreen-control > img {
  filter: invert(1) hue-rotate(180deg) brightness(1.1);
}

/* Anel do pino destacado (criado via JS dentro do painel do Google Maps, por isso fora do escopo) */
.multei-highlight-pulse {
  position: absolute;
  width: 56px;
  height: 56px;
  margin-left: -28px;
  margin-top: -28px;
  border-radius: 50%;
  border: 3px solid rgba(225, 29, 72, 0.85);
  background: rgba(225, 29, 72, 0.18);
  pointer-events: none;
  animation: multeiHighlightPulse 1.6s ease-out infinite;
}

.multei-highlight-pulse--static {
  animation: none;
  transform: scale(1);
  opacity: 0.9;
}

@keyframes multeiHighlightPulse {
  0% {
    transform: scale(0.45);
    opacity: 0.95;
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .multei-highlight-pulse {
    animation: none;
    transform: scale(1);
    opacity: 0.9;
  }
}
</style>
