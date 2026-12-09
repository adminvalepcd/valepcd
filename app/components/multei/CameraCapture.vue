<template>
  <div
    class="camera-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="Câmera para fotografar ocorrência"
  >
    <canvas ref="canvasRef" class="hidden-canvas" />

    <div class="camera-topbar">
      <button
        type="button"
        class="btn-camera-circle"
        aria-label="Fechar câmera"
        data-modal-initial-focus
        @click="$emit('cancel')"
      >
        <MulteiIcon name="x" :size="20" />
      </button>

      <span class="camera-ratio-pill">{{ badgeText }}</span>

      <button
        v-if="torchSupported"
        type="button"
        class="btn-camera-circle"
        :class="{ 'is-torch-on': isTorchOn }"
        :aria-pressed="isTorchOn ? 'true' : 'false'"
        :aria-label="isTorchOn ? 'Desligar lanterna' : 'Ligar lanterna'"
        @click="toggleTorch"
      >
        <MulteiIcon name="zap" :size="19" />
      </button>
      <span v-else class="camera-topbar-spacer" aria-hidden="true"></span>
    </div>

    <div class="video-card">
      <div v-if="isLoading" class="camera-state" role="status" aria-live="polite">
        <LoadingSpinner />
        <p class="camera-state-msg">Iniciando câmera...</p>
      </div>

      <div v-if="error" class="camera-state error" role="alert">
        <MulteiIcon name="alert-triangle" :size="36" class="camera-error-icon" />
        <p class="camera-error-msg">{{ error }}</p>
        <div class="camera-error-actions">
          <button type="button" class="camera-btn-primary" @click="startCamera">
            <MulteiIcon name="refresh" :size="16" />
            <span>Tentar novamente</span>
          </button>
          <button
            v-if="showGallery"
            type="button"
            class="camera-btn-secondary"
            @click="$emit('openGallery')"
          >
            <MulteiIcon name="image" :size="16" />
            <span>Escolher da galeria</span>
          </button>
        </div>
      </div>

      <video
        ref="videoRef"
        autoplay
        playsinline
        muted
        class="camera-video"
        :class="{ 'is-hidden': isLoading || !!error }"
      />

      <div v-if="!isLoading && !error" class="camera-guides" aria-hidden="true">
        <p class="camera-guide-top">
          {{ hintText }}
        </p>
        <p class="camera-guide-bottom">
          Registro anônimo para dados de fiscalização — não gera multa oficial.
        </p>
      </div>

      <div v-if="showCaptureFlash" class="camera-flash" aria-hidden="true"></div>
    </div>

    <span class="sr-only" role="status" aria-live="polite">{{ captureAnnouncement }}</span>

    <!-- Barra inferior: Galeria + Disparador -->
    <div class="camera-shutter-bar">
      <div class="camera-bar-slot is-left">
        <button
          v-if="showGallery"
          type="button"
          class="btn-camera-gallery"
          :disabled="isCapturing"
          @click="$emit('openGallery')"
        >
          <MulteiIcon name="image" :size="18" />
          <span>Galeria</span>
        </button>
      </div>

      <button
        type="button"
        class="btn-shutter"
        :disabled="!stream || !!error || isCapturing"
        :aria-busy="isCapturing ? 'true' : undefined"
        aria-label="Tirar foto"
        @click="handleCapture"
      >
        <span class="shutter-inner">
          <MulteiIcon name="camera" :size="26" />
        </span>
      </button>

      <div class="camera-bar-slot is-right">
        <button
          v-if="showTypeHint"
          type="button"
          class="btn-camera-mode"
          :disabled="isCapturing"
          @click="$emit('chooseCategory')"
        >
          <span>Tipo</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import LoadingSpinner from './LoadingSpinner.vue';
import MulteiIcon from './MulteiIcon.vue';

withDefaults(
  defineProps<{
    showGallery?: boolean;
    showTypeHint?: boolean;
    badgeText?: string;
    hintText?: string;
  }>(),
  {
    showGallery: true,
    showTypeHint: false,
    badgeText: 'Vertical 9:16',
    hintText: 'Mostre o veículo ou obstáculo e a sinalização. Mantenha-se em local seguro.'
  }
);

const emit = defineEmits<{
  (e: 'photoTaken', file: File): void;
  (e: 'openGallery'): void;
  (e: 'chooseCategory'): void;
  (e: 'cancel'): void;
}>();

const videoRef = ref<HTMLVideoElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const stream = ref<MediaStream | null>(null);
const error = ref('');
const isLoading = ref(true);
const isCapturing = ref(false);
const showCaptureFlash = ref(false);
const captureAnnouncement = ref('');
const torchSupported = ref(false);
const isTorchOn = ref(false);
let flashTimer: ReturnType<typeof setTimeout> | null = null;

const stopStream = () => {
  if (stream.value) {
    stream.value.getTracks().forEach((track) => track.stop());
    stream.value = null;
  }
  torchSupported.value = false;
  isTorchOn.value = false;
};

type ExtendedMediaTrackCapabilities = MediaTrackCapabilities & {
  torch?: boolean;
  zoom?: { min: number; max: number; step?: number };
};

type ExtendedMediaTrackSettings = MediaTrackSettings & {
  zoom?: number;
};

const TELE_OR_AUX_LENS_RE = /telephoto|\btele\b|\b2x\b|\b3x\b|\b5x\b|macro|ultra[\s-]?wide|depth|tof|ir\b/i;
const VIRTUAL_MULTI_WIDE_RE = /dual[\s-]?wide|triple/i;
const FRONT_LENS_RE = /front|user|selfie|frontal|truedepth/i;
const BACK_LENS_RE = /back|rear|environment|traseira|camera2\s*0/i;

const buildBaseVideoConstraints = (deviceId?: string): MediaTrackConstraints => ({
  ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
  // Usa orientação natural do sensor (1920x1080) sem forçar aspectRatio 9:16 no driver,
  // evitando crop digital/zoom automático (~2x) em Android e iOS; o SO já rotaciona em retrato.
  width: { ideal: 1920 },
  height: { ideal: 1080 }
});

const findPrimaryBackCameraId = async (currentDeviceId?: string): Promise<string | null> => {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return null;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoInputs = devices.filter((d) => d.kind === 'videoinput' && Boolean(d.deviceId));
    if (videoInputs.length <= 1) return null;

    const backCandidates = videoInputs.filter(
      (d) => BACK_LENS_RE.test(d.label || '') && !FRONT_LENS_RE.test(d.label || '')
    );
    if (backCandidates.length === 0) return null;

    // 1) Prefere câmera traseira principal dedicada (ex.: "Back Camera", "camera2 0, facing back")
    const primaryDedicated = backCandidates.find(
      (d) => !TELE_OR_AUX_LENS_RE.test(d.label || '') && !VIRTUAL_MULTI_WIDE_RE.test(d.label || '')
    );
    if (primaryDedicated && primaryDedicated.deviceId !== currentDeviceId) {
      return primaryDedicated.deviceId;
    }

    // 2) Fallback: qualquer câmera traseira que não seja telefoto/macro/ultra-wide
    const nonTele = backCandidates.find((d) => !TELE_OR_AUX_LENS_RE.test(d.label || ''));
    if (nonTele && nonTele.deviceId !== currentDeviceId) {
      return nonTele.deviceId;
    }
  } catch {
    // enumerateDevices pode falhar em ambientes restritos; mantém stream atual
  }
  return null;
};

const applyOneXZoom = async (track: MediaStreamTrack): Promise<void> => {
  if (typeof track.getCapabilities !== 'function' || typeof track.applyConstraints !== 'function') {
    return;
  }
  try {
    const caps = track.getCapabilities() as ExtendedMediaTrackCapabilities;
    if (!caps?.zoom || typeof caps.zoom.min !== 'number' || typeof caps.zoom.max !== 'number') {
      return;
    }
    const { min, max } = caps.zoom;
    const label = track.label || '';
    const settings =
      typeof track.getSettings === 'function'
        ? (track.getSettings() as ExtendedMediaTrackSettings)
        : null;

    // Na câmera virtual Dual Wide / Triple do iOS, zoom=1 é a lente 0.5x (ultra-wide) e 1x real é zoom=2.
    // Em todas as demais câmeras (Android, iOS Back Camera dedicada, webcam), 1x real é zoom=1.
    const isIosVirtualUltraWideScale = VIRTUAL_MULTI_WIDE_RE.test(label) && min >= 1 && max >= 4;
    const desiredZoom = isIosVirtualUltraWideScale ? 2 : 1;
    const targetZoom = Math.max(min, Math.min(desiredZoom, max));

    if (typeof settings?.zoom === 'number' && Math.abs(settings.zoom - targetZoom) < 0.05) {
      return;
    }

    await track.applyConstraints({
      advanced: [{ zoom: targetZoom } as MediaTrackConstraintSet]
    });
  } catch {
    // Alguns navegadores expõem capabilities.zoom mas rejeitam applyConstraints; segue sem quebrar
  }
};

const requestCameraStream = async (): Promise<MediaStream> => {
  let mediaStream: MediaStream;
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: buildBaseVideoConstraints()
    });
  } catch {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' } }
    });
  }

  const initialTrack = mediaStream.getVideoTracks()[0];
  if (initialTrack) {
    const label = initialTrack.label || '';
    const settings =
      typeof initialTrack.getSettings === 'function'
        ? (initialTrack.getSettings() as ExtendedMediaTrackSettings)
        : null;
    const shouldTryPrimaryLens = TELE_OR_AUX_LENS_RE.test(label) || VIRTUAL_MULTI_WIDE_RE.test(label);

    if (shouldTryPrimaryLens) {
      const primaryId = await findPrimaryBackCameraId(settings?.deviceId);
      if (primaryId) {
        mediaStream.getTracks().forEach((t) => t.stop());
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: buildBaseVideoConstraints(primaryId)
          });
        } catch {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: 'environment' } }
          });
        }
      }
    }
  }

  const activeTrack = mediaStream.getVideoTracks()[0];
  if (activeTrack) {
    await applyOneXZoom(activeTrack);
  }
  return mediaStream;
};

let isUnmounted = false;

const startCamera = async () => {
  stopStream();
  isLoading.value = true;
  error.value = '';
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('UNSUPPORTED');
    }
    const mediaStream = await requestCameraStream();
    if (isUnmounted) {
      mediaStream.getTracks().forEach((t) => t.stop());
      return;
    }
    stream.value = mediaStream;
    if (videoRef.value) {
      videoRef.value.srcObject = mediaStream;
    }
    const track = mediaStream.getVideoTracks()[0];
    const caps = track && typeof track.getCapabilities === 'function'
      ? (track.getCapabilities() as ExtendedMediaTrackCapabilities)
      : null;
    torchSupported.value = Boolean(caps?.torch);
  } catch (err) {
    console.error('[CameraCapture] Erro ao acessar câmera:', err);
    let message = 'Não foi possível acessar a câmera agora.';
    if (err instanceof Error) {
      if (err.message === 'UNSUPPORTED') {
        message = 'Seu navegador não suporta a câmera integrada. Use uma foto da galeria.';
      } else if (err.name === 'NotAllowedError') {
        message = 'Permissão de câmera negada. Libere o acesso nos ajustes do navegador ou escolha uma foto da galeria.';
      } else if (err.name === 'NotFoundError') {
        message = 'Nenhuma câmera encontrada neste aparelho. Escolha uma foto da galeria.';
      }
    }
    error.value = message;
  } finally {
    isLoading.value = false;
  }
};

const toggleTorch = async () => {
  const track = stream.value?.getVideoTracks()[0];
  if (!track || !torchSupported.value) return;
  const next = !isTorchOn.value;
  try {
    await track.applyConstraints({
      advanced: [{ torch: next } as MediaTrackConstraintSet]
    });
    isTorchOn.value = next;
  } catch {
    torchSupported.value = false;
    isTorchOn.value = false;
  }
};

onMounted(() => {
  void startCamera();
});

onBeforeUnmount(() => {
  isUnmounted = true;
  if (flashTimer) {
    clearTimeout(flashTimer);
    flashTimer = null;
  }
  stopStream();
});

const TARGET_WIDTH = 1080;
const TARGET_HEIGHT = 1920;

const handleCapture = () => {
  if (isCapturing.value || !videoRef.value || !canvasRef.value) return;

  const video = videoRef.value;
  const canvas = canvasRef.value;
  // F36: evita gerar JPEG preto antes do primeiro frame decodificado
  if (!video.videoWidth || !video.videoHeight) {
    captureAnnouncement.value = 'Aguarde a imagem da câmera carregar.';
    return;
  }

  isCapturing.value = true;
  showCaptureFlash.value = true;
  captureAnnouncement.value = 'Foto capturada.';
  if (flashTimer) clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    showCaptureFlash.value = false;
  }, 160);

  const srcW = video.videoWidth;
  const srcH = video.videoHeight;
  const targetAspect = TARGET_WIDTH / TARGET_HEIGHT; // 9:16 (1080x1920)
  const srcAspect = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sWidth = srcW;
  let sHeight = srcH;

  if (srcAspect > targetAspect) {
    sWidth = Math.round(srcH * targetAspect);
    sx = Math.round((srcW - sWidth) / 2);
  } else if (srcAspect < targetAspect) {
    sHeight = Math.round(srcW / targetAspect);
    sy = Math.round((srcH - sHeight) / 2);
  }

  canvas.width = TARGET_WIDTH;
  canvas.height = TARGET_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) {
    isCapturing.value = false;
    return;
  }

  context.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);
  canvas.toBlob(
    (blob) => {
      isCapturing.value = false;
      if (blob) {
        const fileName = `ocorrencia-${Date.now()}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });
        emit('photoTaken', file);
      }
    },
    'image/jpeg',
    0.92
  );
};
</script>

<style scoped>
.camera-backdrop {
  position: fixed;
  inset: 0;
  background-color: #05070b;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  z-index: 10040;
  padding: calc(0.65rem + env(safe-area-inset-top, 0px)) 0.75rem calc(1rem + env(safe-area-inset-bottom, 0px));
  gap: 0.65rem;
}

.hidden-canvas {
  display: none;
}

.camera-topbar {
  width: 100%;
  max-width: 460px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.camera-topbar-spacer {
  width: 44px;
  height: 44px;
}

.btn-camera-circle {
  width: 44px;
  height: 44px;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(15, 23, 42, 0.78);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.btn-camera-circle:hover {
  background: rgba(30, 41, 59, 0.95);
}

.btn-camera-circle.is-torch-on {
  background: #facc15;
  border-color: #facc15;
  color: #1c1917;
}

.camera-ratio-pill {
  padding: 0.32rem 0.78rem;
  border-radius: 9999px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.24);
  color: #f8fafc;
  font-size: 0.78rem;
  font-weight: 700;
}

.video-card {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  aspect-ratio: 9 / 16;
  max-width: 100%;
  max-height: 100%;
  background-color: #0f172a;
  border-radius: 18px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.camera-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity 0.22s ease;
}

.camera-video.is-hidden {
  opacity: 0;
}

.camera-guides {
  position: absolute;
  inset: 0;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  pointer-events: none;
}

.camera-guide-top,
.camera-guide-bottom {
  margin: 0;
  max-width: 92%;
  padding: 0.45rem 0.75rem;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #f8fafc;
  text-align: center;
  line-height: 1.35;
}

.camera-guide-top {
  font-size: 0.8rem;
  font-weight: 600;
}

.camera-guide-bottom {
  font-size: 0.75rem;
  color: #e2e8f0;
}

.camera-flash {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.72);
  pointer-events: none;
}

.camera-state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  text-align: center;
  gap: 0.75rem;
}

.camera-state-msg {
  color: #ffffff;
  margin: 0;
  font-size: 0.96rem;
  font-weight: 600;
}

.camera-error-icon {
  color: #fca5a5;
}

.camera-error-msg {
  margin: 0;
  color: #fecaca;
  font-size: 0.94rem;
  line-height: 1.45;
  max-width: 300px;
}

.camera-error-actions {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  width: 100%;
  max-width: 240px;
  margin-top: 0.35rem;
}

.camera-btn-primary,
.camera-btn-secondary {
  min-height: 44px;
  padding: 0 1rem;
  border-radius: 10px;
  font-weight: 700;
  font-size: 0.88rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  cursor: pointer;
}

.camera-btn-primary {
  background: var(--mp-brand, #86007d);
  color: #ffffff;
  border: 1.5px solid var(--mp-brand, #86007d);
}

.camera-btn-secondary {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.32);
}

.camera-shutter-bar {
  width: 100%;
  max-width: 460px;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
}

.camera-bar-slot.is-left {
  justify-self: start;
}

.camera-bar-slot.is-right {
  justify-self: end;
}

.btn-camera-gallery,
.btn-camera-mode {
  min-height: 44px;
  padding: 0 0.9rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.34);
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  font-size: 0.84rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.btn-camera-gallery:hover:not(:disabled),
.btn-camera-mode:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.22);
}

.btn-shutter {
  background: #ffffff;
  border: 4px solid rgba(255, 255, 255, 0.55);
  padding: 5px;
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.14s ease, opacity 0.14s ease;
}

.btn-shutter:hover:not(:disabled) {
  transform: scale(1.04);
}

.btn-shutter:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.shutter-inner {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: var(--mp-brand, #86007d);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
}

.btn-camera-circle:focus-visible,
.btn-camera-gallery:focus-visible,
.btn-camera-mode:focus-visible,
.btn-shutter:focus-visible {
  outline: 3px solid var(--mp-focus-ring-light, #f687d4);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .camera-video,
  .btn-shutter,
  .btn-camera-circle,
  .btn-camera-gallery,
  .btn-camera-mode {
    transition: none;
  }
  .camera-flash {
    display: none;
  }
}
</style>
