<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="blur-editor-backdrop"
      role="presentation"
      @click.self="requestClose"
    >
      <div
        ref="dialogRef"
        class="blur-editor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="blur-editor-title"
        aria-describedby="blur-editor-desc"
        @keydown="onDialogKeydown"
      >
        <!-- Cabeçalho -->
        <header class="blur-editor-header">
          <div class="blur-editor-header-text">
            <div class="blur-editor-title-row">
              <h3 id="blur-editor-title" class="blur-editor-title">
                <PanelIcon name="shield" :size="18" />
                <span>Editar desfoque da foto</span>
              </h3>
              <span v-if="totalPhotos > 1" class="blur-editor-photo-pill tabular-nums">
                Foto {{ photoIndex + 1 }} de {{ totalPhotos }}
              </span>
            </div>
            <p id="blur-editor-desc" class="blur-editor-subtitle">
              Arraste sobre placas, rostos ou reflexos que ficaram visíveis. Ao salvar, esta imagem substituirá a foto antiga definitivamente.
              <template v-if="locationLabel"> · {{ locationLabel }}</template>
            </p>
          </div>
          <button
            type="button"
            class="blur-editor-close-btn"
            aria-label="Fechar editor de desfoque"
            :disabled="isSaving"
            @click="requestClose"
          >
            <PanelIcon name="close" :size="18" />
          </button>
        </header>

        <!-- Barra de ferramentas -->
        <div
          class="blur-editor-toolbar"
          role="toolbar"
          aria-label="Ferramentas de desfoque manual"
        >
          <!-- Grupo 1: Modo / Ferramenta -->
          <div class="blur-toolbar-group" role="group" aria-label="Ferramenta de marcação">
            <button
              type="button"
              class="blur-tool-btn"
              :class="{ 'is-active': activeTool === 'rect' }"
              :aria-pressed="activeTool === 'rect' ? 'true' : 'false'"
              :disabled="!isImageReady || isSaving"
              data-modal-initial-focus
              @click="activeTool = 'rect'"
            >
              <PanelIcon name="square-dashed" :size="15" />
              <span>Retângulo</span>
            </button>
            <button
              type="button"
              class="blur-tool-btn"
              :class="{ 'is-active': activeTool === 'brush' }"
              :aria-pressed="activeTool === 'brush' ? 'true' : 'false'"
              :disabled="!isImageReady || isSaving"
              @click="activeTool = 'brush'"
            >
              <PanelIcon name="brush" :size="15" />
              <span>Pincel</span>
            </button>
            <button
              v-if="zoom > 1"
              type="button"
              class="blur-tool-btn"
              :class="{ 'is-active': activeTool === 'pan' }"
              :aria-pressed="activeTool === 'pan' ? 'true' : 'false'"
              :disabled="!isImageReady || isSaving"
              @click="activeTool = 'pan'"
            >
              <PanelIcon name="move" :size="15" />
              <span>Mover</span>
            </button>
          </div>

          <!-- Tamanho do pincel -->
          <div
            v-if="activeTool === 'brush'"
            class="blur-toolbar-group"
            role="group"
            aria-label="Tamanho do pincel"
          >
            <span class="blur-toolbar-label">Tamanho:</span>
            <button
              v-for="preset in BRUSH_PRESETS"
              :key="preset.key"
              type="button"
              class="blur-tool-chip"
              :class="{ 'is-active': brushSizeKey === preset.key }"
              :aria-pressed="brushSizeKey === preset.key ? 'true' : 'false'"
              :aria-label="`Pincel ${preset.ariaLabel}`"
              :disabled="!isImageReady || isSaving"
              @click="brushSizeKey = preset.key"
            >
              {{ preset.label }}
            </button>
          </div>

          <!-- Grupo 2: Zoom -->
          <div class="blur-toolbar-group" role="group" aria-label="Zoom da foto">
            <button
              type="button"
              class="blur-tool-icon-btn"
              aria-label="Diminuir zoom"
              :disabled="!isImageReady || zoom <= ZOOM_LEVELS[0]"
              @click="stepZoom(-1)"
            >
              <PanelIcon name="zoom-out" :size="15" />
            </button>
            <button
              type="button"
              class="blur-tool-zoom-readout tabular-nums"
              :aria-label="`Zoom atual ${Math.round(zoom * 100)}%, clique para ajustar à tela`"
              :disabled="!isImageReady || zoom === 1"
              @click="resetZoom"
            >
              {{ Math.round(zoom * 100) }}%
            </button>
            <button
              type="button"
              class="blur-tool-icon-btn"
              aria-label="Aumentar zoom"
              :disabled="!isImageReady || zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]"
              @click="stepZoom(1)"
            >
              <PanelIcon name="zoom-in" :size="15" />
            </button>
          </div>

          <!-- Grupo 3: Histórico e visualização -->
          <div class="blur-toolbar-group blur-toolbar-group-end" role="group" aria-label="Histórico e comparação">
            <button
              type="button"
              class="blur-tool-btn"
              :disabled="regions.length === 0 || isSaving"
              title="Desfazer (Ctrl+Z)"
              @click="undoRegion"
            >
              <PanelIcon name="undo" :size="15" />
              <span>Desfazer</span>
            </button>
            <button
              type="button"
              class="blur-tool-btn"
              :disabled="redoStack.length === 0 || isSaving"
              title="Refazer (Ctrl+Y)"
              @click="redoRegion"
            >
              <PanelIcon name="redo" :size="15" />
              <span>Refazer</span>
            </button>
            <button
              type="button"
              class="blur-tool-btn"
              :disabled="regions.length === 0 || isSaving"
              @click="clearRegions"
            >
              <PanelIcon name="trash" :size="15" />
              <span>Limpar</span>
            </button>
            <button
              type="button"
              class="blur-tool-btn"
              :class="{ 'is-active': showOutlines }"
              :aria-pressed="showOutlines ? 'true' : 'false'"
              :disabled="!isImageReady || regions.length === 0"
              @click="toggleOutlines"
            >
              <PanelIcon :name="showOutlines ? 'eye' : 'eye-off'" :size="15" />
              <span>Contornos</span>
            </button>
            <button
              type="button"
              class="blur-tool-btn"
              :class="{ 'is-active': isComparingBefore }"
              :disabled="!isImageReady || regions.length === 0"
              @pointerdown.prevent="startCompareBefore"
              @pointerup="stopCompareBefore"
              @pointerleave="stopCompareBefore"
              @pointercancel="stopCompareBefore"
              @keydown.space.prevent="startCompareBefore"
              @keyup.space="stopCompareBefore"
              @keydown.enter.prevent="startCompareBefore"
              @keyup.enter="stopCompareBefore"
              @blur="stopCompareBefore"
            >
              <span>Segurar: antes</span>
            </button>
          </div>
        </div>

        <!-- Área de edição (Canvas) -->
        <div
          ref="stageRef"
          class="blur-editor-stage"
          :class="{
            'is-tool-pan': activeTool === 'pan',
            'is-tool-draw': activeTool !== 'pan' && isImageReady
          }"
        >
          <div v-if="isLoadingImage" class="blur-stage-state" role="status">
            <PanelIcon name="refresh" :size="22" class="blur-spin-icon" />
            <span>Carregando imagem em alta resolução...</span>
          </div>

          <div v-else-if="imageLoadError" class="blur-stage-state is-error" role="alert">
            <PanelIcon name="alert-triangle" :size="22" />
            <p>{{ imageLoadError }}</p>
            <button type="button" class="blur-btn-secondary" @click="loadEditableImage">
              <PanelIcon name="refresh" :size="15" />
              <span>Tentar novamente</span>
            </button>
          </div>

          <div
            v-show="isImageReady"
            class="blur-canvas-frame"
            :style="canvasFrameStyle"
          >
            <canvas
              ref="canvasRef"
              class="blur-editor-canvas"
              :class="{
                'is-tool-rect': activeTool === 'rect',
                'is-tool-brush': activeTool === 'brush',
                'is-tool-pan': activeTool === 'pan'
              }"
              :style="canvasDisplayStyle"
              @pointerdown="onCanvasPointerDown"
              @pointermove="onCanvasPointerMove"
              @pointerup="onCanvasPointerUp"
              @pointercancel="onCanvasPointerCancel"
              @pointerleave="onCanvasPointerLeave"
            ></canvas>
            <span v-if="isComparingBefore" class="blur-compare-badge">
              Foto atual (antes dos novos desfoques)
            </span>
          </div>
        </div>

        <!-- Confirmação inline ao descartar alterações não salvas (sem confirm() nativo) -->
        <div
          v-if="confirmDiscardOpen"
          class="blur-discard-confirm"
          role="alertdialog"
          aria-labelledby="blur-discard-title"
        >
          <p id="blur-discard-title" class="blur-discard-text">
            <PanelIcon name="alert-triangle" :size="16" />
            <span>Você aplicou {{ regionsCountLabel }} ainda não {{ regions.length === 1 ? 'salva' : 'salvas' }}. Deseja descartar e fechar?</span>
          </p>
          <div class="blur-discard-actions">
            <button
              type="button"
              class="blur-btn-secondary"
              @click="confirmDiscardOpen = false"
            >
              Continuar editando
            </button>
            <button
              type="button"
              class="blur-btn-danger"
              @click="confirmCloseNow"
            >
              Descartar alterações
            </button>
          </div>
        </div>

        <!-- Erro ao salvar ou gerar imagem -->
        <p v-if="localError || saveError" class="blur-editor-error" role="alert">
          <PanelIcon name="alert-triangle" :size="16" />
          <span>{{ localError || saveError }}</span>
        </p>

        <!-- Rodapé -->
        <footer class="blur-editor-footer">
          <div class="blur-footer-status">
            <span v-if="regions.length === 0" class="blur-status-hint">
              Desenhe ao menos 1 área para habilitar o salvamento.
            </span>
            <span v-else class="blur-status-count tabular-nums">
              <PanelIcon name="shield-check" :size="15" />
              <span>{{ regionsCountLabel }} · pronta para substituir a imagem atual</span>
            </span>
          </div>

          <div class="blur-footer-actions">
            <button
              type="button"
              class="blur-btn-secondary"
              :disabled="isSaving"
              @click="requestClose"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="blur-btn-primary"
              :disabled="!isImageReady || regions.length === 0 || isSaving || isExporting"
              @click="handleSave"
            >
              <PanelIcon name="save" :size="15" />
              <span>{{ isSaving || isExporting ? 'Salvando nova foto...' : 'Salvar nova foto' }}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue';
import {
  applyManualPrivacyBlurRegions,
  renderManualBlurredImageDataUrl,
  type ManualBlurPoint,
  type ManualBlurRegion
} from '~/services/imageProcessor';
import { fetchIncidentPhotoBlobUrlForEditing } from '~/services/firebaseService';
import { useModalAccessibility } from '~/composables/useModalAccessibility';
import PanelIcon from './PanelIcon.vue';

const props = defineProps<{
  open: boolean;
  ocorrenciaId: string;
  photoUrl: string;
  photoIndex: 0 | 1;
  totalPhotos: number;
  locationLabel: string;
  isSaving: boolean;
  saveError: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'save', payload: { imageDataUrl: string; photoIndex: 0 | 1; regionsCount: number }): void;
}>();

type EditorTool = 'rect' | 'brush' | 'pan';
type BrushPresetKey = 'sm' | 'md' | 'lg';

const ZOOM_LEVELS = [1, 1.5, 2, 3] as const;
const BRUSH_PRESETS: ReadonlyArray<{
  key: BrushPresetKey;
  label: string;
  ariaLabel: string;
  radiusNorm: number;
}> = [
  { key: 'sm', label: 'P', ariaLabel: 'pequeno', radiusNorm: 0.02 },
  { key: 'md', label: 'M', ariaLabel: 'médio', radiusNorm: 0.04 },
  { key: 'lg', label: 'G', ariaLabel: 'grande', radiusNorm: 0.075 }
];

const MAX_PREVIEW_EDGE = 1440;

const dialogRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

const isLoadingImage = ref(false);
const imageLoadError = ref('');
const localError = ref('');
const isImageReady = ref(false);
const isExporting = ref(false);
const confirmDiscardOpen = ref(false);

const activeTool = ref<EditorTool>('rect');
const brushSizeKey = ref<BrushPresetKey>('md');
const zoom = ref<number>(1);
const showOutlines = ref(true);
const isComparingBefore = ref(false);

const regions = ref<ManualBlurRegion[]>([]);
const redoStack = ref<ManualBlurRegion[]>([]);

// Dimensões do canvas de exibição (base = 100% ajustado à tela)
const baseDisplayWidth = ref(0);
const baseDisplayHeight = ref(0);

// Estado interno fora da reatividade do Vue para desenho em 60fps
let loadSequence = 0;
let activeRevokeObjectUrl: (() => void) | null = null;
let loadedSourceImage: HTMLImageElement | null = null;
let basePreviewCanvas: HTMLCanvasElement | null = null;
let committedPreviewCanvas: HTMLCanvasElement | null = null;
let previewWidth = 0;
let previewHeight = 0;

let activePointerId: number | null = null;
let draftRectStart: ManualBlurPoint | null = null;
let draftRectCurrent: { x: number; y: number; width: number; height: number } | null = null;
let draftBrushPoints: ManualBlurPoint[] = [];
let hoverBrushPoint: ManualBlurPoint | null = null;
let panStartClient: { x: number; y: number; scrollLeft: number; scrollTop: number } | null = null;
let regionIdCounter = 0;

const currentBrushRadiusNorm = computed(
  () => BRUSH_PRESETS.find((p) => p.key === brushSizeKey.value)?.radiusNorm ?? 0.04
);

const regionsCountLabel = computed(() => {
  const n = regions.value.length;
  return n === 1 ? '1 área desfocada' : `${n} áreas desfocadas`;
});

const canvasDisplayStyle = computed(() => {
  if (!baseDisplayWidth.value || !baseDisplayHeight.value) return {};
  return {
    width: `${Math.round(baseDisplayWidth.value * zoom.value)}px`,
    height: `${Math.round(baseDisplayHeight.value * zoom.value)}px`
  };
});

const canvasFrameStyle = computed(() => {
  if (!baseDisplayWidth.value || !baseDisplayHeight.value) return {};
  return {
    width: `${Math.round(baseDisplayWidth.value * zoom.value)}px`,
    height: `${Math.round(baseDisplayHeight.value * zoom.value)}px`
  };
});

const cleanupLoadedImage = () => {
  if (activeRevokeObjectUrl) {
    try {
      activeRevokeObjectUrl();
    } catch {}
    activeRevokeObjectUrl = null;
  }
  loadedSourceImage = null;
  basePreviewCanvas = null;
  committedPreviewCanvas = null;
  previewWidth = 0;
  previewHeight = 0;
  isImageReady.value = false;
};

const resetEditorState = () => {
  regions.value = [];
  redoStack.value = [];
  activeTool.value = 'rect';
  brushSizeKey.value = 'md';
  zoom.value = 1;
  showOutlines.value = true;
  isComparingBefore.value = false;
  confirmDiscardOpen.value = false;
  localError.value = '';
  imageLoadError.value = '';
  activePointerId = null;
  draftRectStart = null;
  draftRectCurrent = null;
  draftBrushPoints = [];
  hoverBrushPoint = null;
  panStartClient = null;
};

const computeBaseDisplayDimensions = () => {
  if (!loadedSourceImage || !stageRef.value) return;
  const natW = Math.max(1, loadedSourceImage.naturalWidth || loadedSourceImage.width);
  const natH = Math.max(1, loadedSourceImage.naturalHeight || loadedSourceImage.height);
  const stageRect = stageRef.value.getBoundingClientRect();
  const availW = Math.max(260, stageRect.width - 32);
  const availH = Math.max(220, stageRect.height - 32);
  const ratio = Math.min(availW / natW, availH / natH, 1.5);
  baseDisplayWidth.value = Math.max(120, Math.round(natW * ratio));
  baseDisplayHeight.value = Math.max(120, Math.round(natH * ratio));
};

const rebuildCommittedPreview = () => {
  if (!basePreviewCanvas || !committedPreviewCanvas) return;
  const cCtx = committedPreviewCanvas.getContext('2d');
  if (!cCtx) return;
  cCtx.clearRect(0, 0, previewWidth, previewHeight);
  cCtx.drawImage(basePreviewCanvas, 0, 0);
  if (regions.value.length > 0) {
    applyManualPrivacyBlurRegions(cCtx, previewWidth, previewHeight, regions.value, {
      showOutline: true,
      highlightOutlines: showOutlines.value
    });
  }
  paintVisibleCanvas();
};

const paintVisibleCanvas = () => {
  const canvas = canvasRef.value;
  if (!canvas || !basePreviewCanvas || !committedPreviewCanvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, previewWidth, previewHeight);
  if (isComparingBefore.value) {
    ctx.drawImage(basePreviewCanvas, 0, 0);
    return;
  }

  ctx.drawImage(committedPreviewCanvas, 0, 0);

  const scale = Math.max(1, Math.max(previewWidth, previewHeight) / 900);

  // Preview em tempo real do retângulo sendo desenhado
  if (draftRectCurrent) {
    const x = draftRectCurrent.x * previewWidth;
    const y = draftRectCurrent.y * previewHeight;
    const w = draftRectCurrent.width * previewWidth;
    const h = draftRectCurrent.height * previewHeight;
    ctx.save();
    ctx.fillStyle = 'rgba(134, 0, 125, 0.22)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, 2.5 * scale);
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = '#c026d3';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.setLineDash([6 * scale, 4 * scale]);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  // Preview em tempo real do traço de pincel sendo desenhado
  if (draftBrushPoints.length > 0) {
    const rPx = Math.max(4, currentBrushRadiusNorm.value * Math.min(previewWidth, previewHeight));
    ctx.save();
    ctx.strokeStyle = 'rgba(162, 28, 175, 0.45)';
    ctx.fillStyle = 'rgba(162, 28, 175, 0.45)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = rPx * 2;
    if (draftBrushPoints.length === 1) {
      const p0 = draftBrushPoints[0]!;
      ctx.beginPath();
      ctx.arc(p0.x * previewWidth, p0.y * previewHeight, rPx, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(draftBrushPoints[0]!.x * previewWidth, draftBrushPoints[0]!.y * previewHeight);
      for (let i = 1; i < draftBrushPoints.length; i++) {
        ctx.lineTo(draftBrushPoints[i]!.x * previewWidth, draftBrushPoints[i]!.y * previewHeight);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Cursor circular do pincel ao passar o mouse
  if (activeTool.value === 'brush' && hoverBrushPoint && !draftBrushPoints.length && !isComparingBefore.value) {
    const rPx = Math.max(4, currentBrushRadiusNorm.value * Math.min(previewWidth, previewHeight));
    const cx = hoverBrushPoint.x * previewWidth;
    const cy = hoverBrushPoint.y * previewHeight;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = Math.max(2, 2.2 * scale);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, rPx - 1.5 * scale), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(134, 0, 125, 0.95)';
    ctx.lineWidth = Math.max(1.2, 1.5 * scale);
    ctx.stroke();
    ctx.restore();
  }
};

const loadEditableImage = async () => {
  if (!props.open || !props.photoUrl) return;
  const seq = ++loadSequence;
  cleanupLoadedImage();
  isLoadingImage.value = true;
  imageLoadError.value = '';
  localError.value = '';

  try {
    const { objectUrl, revoke } = await fetchIncidentPhotoBlobUrlForEditing({
      ocorrenciaId: props.ocorrenciaId,
      photoIndex: props.photoIndex,
      photoUrl: props.photoUrl
    });

    if (seq !== loadSequence || !props.open) {
      revoke();
      return;
    }

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Falha ao decodificar a imagem.'));
      el.src = objectUrl;
    });

    if (seq !== loadSequence || !props.open) {
      revoke();
      return;
    }

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) {
      revoke();
      throw new Error('A imagem carregada não possui dimensões válidas.');
    }

    activeRevokeObjectUrl = revoke;
    loadedSourceImage = img;

    // Prepara buffers de preview com limite de 1440px para manter 60fps suaves
    const scale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(natW, natH));
    previewWidth = Math.max(1, Math.round(natW * scale));
    previewHeight = Math.max(1, Math.round(natH * scale));

    basePreviewCanvas = document.createElement('canvas');
    basePreviewCanvas.width = previewWidth;
    basePreviewCanvas.height = previewHeight;
    const bCtx = basePreviewCanvas.getContext('2d');
    if (!bCtx) throw new Error('Contexto 2D do Canvas indisponível.');
    bCtx.imageSmoothingEnabled = true;
    bCtx.imageSmoothingQuality = 'high';
    bCtx.drawImage(img, 0, 0, previewWidth, previewHeight);

    // Verifica que o canvas não está tainted antes de liberar a edição
    bCtx.getImageData(0, 0, 1, 1);

    committedPreviewCanvas = document.createElement('canvas');
    committedPreviewCanvas.width = previewWidth;
    committedPreviewCanvas.height = previewHeight;

    isImageReady.value = true;
    await nextTick();
    if (canvasRef.value) {
      canvasRef.value.width = previewWidth;
      canvasRef.value.height = previewHeight;
    }
    computeBaseDisplayDimensions();
    rebuildCommittedPreview();
  } catch (err) {
    if (seq !== loadSequence) return;
    cleanupLoadedImage();
    const msg =
      err instanceof Error && err.message
        ? err.message
        : 'Não foi possível carregar a imagem para edição.';
    imageLoadError.value = msg;
  } finally {
    if (seq === loadSequence) {
      isLoadingImage.value = false;
    }
  }
};

const getNormalizedPoint = (event: PointerEvent): ManualBlurPoint | null => {
  const canvas = canvasRef.value;
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
  };
};

const onCanvasPointerDown = (event: PointerEvent) => {
  if (!isImageReady.value || props.isSaving || isComparingBefore.value) return;
  if (event.button !== 0 && event.pointerType === 'mouse') return;

  localError.value = '';
  confirmDiscardOpen.value = false;

  if (activeTool.value === 'pan') {
    const stage = stageRef.value;
    if (!stage) return;
    activePointerId = event.pointerId;
    canvasRef.value?.setPointerCapture?.(event.pointerId);
    panStartClient = {
      x: event.clientX,
      y: event.clientY,
      scrollLeft: stage.scrollLeft,
      scrollTop: stage.scrollTop
    };
    event.preventDefault();
    return;
  }

  const pt = getNormalizedPoint(event);
  if (!pt) return;

  activePointerId = event.pointerId;
  canvasRef.value?.setPointerCapture?.(event.pointerId);
  event.preventDefault();

  if (activeTool.value === 'rect') {
    draftRectStart = pt;
    draftRectCurrent = { x: pt.x, y: pt.y, width: 0, height: 0 };
    paintVisibleCanvas();
  } else if (activeTool.value === 'brush') {
    draftBrushPoints = [pt];
    paintVisibleCanvas();
  }
};

const onCanvasPointerMove = (event: PointerEvent) => {
  if (!isImageReady.value) return;

  if (activeTool.value === 'pan' && panStartClient && activePointerId === event.pointerId) {
    const stage = stageRef.value;
    if (stage) {
      stage.scrollLeft = panStartClient.scrollLeft - (event.clientX - panStartClient.x);
      stage.scrollTop = panStartClient.scrollTop - (event.clientY - panStartClient.y);
    }
    return;
  }

  const pt = getNormalizedPoint(event);
  if (!pt) return;

  if (activePointerId === null) {
    if (activeTool.value === 'brush' && event.pointerType === 'mouse') {
      hoverBrushPoint = pt;
      paintVisibleCanvas();
    }
    return;
  }

  if (activePointerId !== event.pointerId) return;

  if (activeTool.value === 'rect' && draftRectStart) {
    const x = Math.min(draftRectStart.x, pt.x);
    const y = Math.min(draftRectStart.y, pt.y);
    const width = Math.abs(pt.x - draftRectStart.x);
    const height = Math.abs(pt.y - draftRectStart.y);
    draftRectCurrent = { x, y, width, height };
    paintVisibleCanvas();
  } else if (activeTool.value === 'brush' && draftBrushPoints.length > 0) {
    const last = draftBrushPoints[draftBrushPoints.length - 1]!;
    const dx = pt.x - last.x;
    const dy = pt.y - last.y;
    if (dx * dx + dy * dy >= 0.000012) {
      draftBrushPoints.push(pt);
      paintVisibleCanvas();
    }
  }
};

const finishPointerInteraction = (event: PointerEvent, commit: boolean) => {
  if (activePointerId !== event.pointerId) return;
  try {
    canvasRef.value?.releasePointerCapture?.(event.pointerId);
  } catch {}
  activePointerId = null;

  if (activeTool.value === 'pan') {
    panStartClient = null;
    return;
  }

  if (activeTool.value === 'rect') {
    const rect = draftRectCurrent;
    draftRectStart = null;
    draftRectCurrent = null;
    if (commit && rect && rect.width * previewWidth >= 6 && rect.height * previewHeight >= 6) {
      regions.value = [
        ...regions.value,
        {
          id: `rect-${++regionIdCounter}`,
          shape: 'rect',
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height
        }
      ];
      redoStack.value = [];
      rebuildCommittedPreview();
    } else {
      paintVisibleCanvas();
    }
    return;
  }

  if (activeTool.value === 'brush') {
    const pts = draftBrushPoints;
    draftBrushPoints = [];
    if (commit && pts.length > 0) {
      regions.value = [
        ...regions.value,
        {
          id: `brush-${++regionIdCounter}`,
          shape: 'brush',
          radius: currentBrushRadiusNorm.value,
          points: pts
        }
      ];
      redoStack.value = [];
      rebuildCommittedPreview();
    } else {
      paintVisibleCanvas();
    }
  }
};

const onCanvasPointerUp = (event: PointerEvent) => {
  finishPointerInteraction(event, true);
};

const onCanvasPointerCancel = (event: PointerEvent) => {
  finishPointerInteraction(event, false);
};

const onCanvasPointerLeave = () => {
  if (hoverBrushPoint) {
    hoverBrushPoint = null;
    paintVisibleCanvas();
  }
};

const undoRegion = () => {
  if (regions.value.length === 0 || props.isSaving) return;
  const copy = [...regions.value];
  const removed = copy.pop();
  regions.value = copy;
  if (removed) {
    redoStack.value = [...redoStack.value, removed];
  }
  rebuildCommittedPreview();
};

const redoRegion = () => {
  if (redoStack.value.length === 0 || props.isSaving) return;
  const nextRedo = [...redoStack.value];
  const restored = nextRedo.pop();
  redoStack.value = nextRedo;
  if (restored) {
    regions.value = [...regions.value, restored];
  }
  rebuildCommittedPreview();
};

const clearRegions = () => {
  if (regions.value.length === 0 || props.isSaving) return;
  regions.value = [];
  redoStack.value = [];
  isComparingBefore.value = false;
  rebuildCommittedPreview();
};

const toggleOutlines = () => {
  showOutlines.value = !showOutlines.value;
  rebuildCommittedPreview();
};

const startCompareBefore = () => {
  if (!isImageReady.value || regions.value.length === 0) return;
  isComparingBefore.value = true;
  paintVisibleCanvas();
};

const stopCompareBefore = () => {
  if (!isComparingBefore.value) return;
  isComparingBefore.value = false;
  paintVisibleCanvas();
};

const stepZoom = (delta: 1 | -1) => {
  const idx = ZOOM_LEVELS.findIndex((z) => z === zoom.value);
  const currentIdx = idx >= 0 ? idx : 0;
  const nextIdx = Math.min(ZOOM_LEVELS.length - 1, Math.max(0, currentIdx + delta));
  zoom.value = ZOOM_LEVELS[nextIdx] ?? 1;
  if (zoom.value <= 1 && activeTool.value === 'pan') {
    activeTool.value = 'rect';
  }
};

const resetZoom = () => {
  zoom.value = 1;
  if (activeTool.value === 'pan') {
    activeTool.value = 'rect';
  }
};

const onDialogKeydown = (event: KeyboardEvent) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    if (event.shiftKey) redoRegion();
    else undoRegion();
  } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault();
    redoRegion();
  }
};

const requestClose = () => {
  if (props.isSaving || isExporting.value) return;
  if (regions.value.length > 0 && !confirmDiscardOpen.value) {
    confirmDiscardOpen.value = true;
    return;
  }
  confirmDiscardOpen.value = false;
  emit('close');
};

const confirmCloseNow = () => {
  if (props.isSaving || isExporting.value) return;
  confirmDiscardOpen.value = false;
  emit('close');
};

const handleSave = async () => {
  if (!loadedSourceImage || regions.value.length === 0 || props.isSaving || isExporting.value) return;
  localError.value = '';
  confirmDiscardOpen.value = false;
  isExporting.value = true;
  try {
    const { dataUrl } = renderManualBlurredImageDataUrl(loadedSourceImage, regions.value);
    emit('save', {
      imageDataUrl: dataUrl,
      photoIndex: props.photoIndex,
      regionsCount: regions.value.length
    });
  } catch {
    localError.value = 'Não foi possível gerar a nova imagem com desfoque. Tente novamente.';
  } finally {
    isExporting.value = false;
  }
};

const openRef = computed(() => props.open);

useModalAccessibility({
  modalRef: dialogRef,
  isOpen: openRef,
  canClose: () => !props.isSaving && !isExporting.value,
  onRequestClose: () => {
    if (confirmDiscardOpen.value) {
      confirmDiscardOpen.value = false;
      return 'subview';
    }
    if (regions.value.length > 0) {
      confirmDiscardOpen.value = true;
      return 'subview';
    }
    emit('close');
    return 'closed';
  }
});

const handleWindowResize = () => {
  if (props.open && isImageReady.value) {
    computeBaseDisplayDimensions();
  }
};

watch(
  () => [props.open, props.photoUrl, props.photoIndex] as const,
  ([isOpen]) => {
    if (isOpen) {
      resetEditorState();
      void nextTick(() => {
        void loadEditableImage();
      });
      if (typeof window !== 'undefined') {
        window.addEventListener('resize', handleWindowResize);
      }
    } else {
      loadSequence++;
      cleanupLoadedImage();
      resetEditorState();
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleWindowResize);
      }
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  loadSequence++;
  cleanupLoadedImage();
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', handleWindowResize);
  }
});
</script>

<style scoped>
.blur-editor-backdrop {
  position: fixed;
  inset: 0;
  z-index: calc(var(--pp-z-lightbox, 9999) + 10);
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  color-scheme: light;
  --pp-text-primary: #0f172a;
  --pp-text-secondary: #475569;
  --pp-surface: #ffffff;
  --pp-surface-alt: #f8fafc;
  --pp-surface-hover: #e2e8f0;
  --pp-border: #cbd5e1;
  --pp-border-strong: #64748b;
  --pp-accent: #86007d;
  --pp-accent-hover: #6a0063;
  --pp-accent-ink: #7a0072;
  --pp-accent-text: #ffffff;
  --pp-selected-bg: #fdf2fc;
  --pp-selected-border: #c06cb9;
  --pp-btn-radius: 10px;
  --pp-green-bg: #ecfdf5;
  --pp-green-border: #34d399;
  --pp-green-text: #065f46;
  --pp-red-bg: #fef2f2;
  --pp-red-border: #f87171;
  --pp-red-text: #991b1b;
  --pp-danger-solid: #b91c1c;
  --pp-danger-solid-hover: #991b1b;
  --pp-danger-solid-text: #ffffff;
  --pp-amber-bg: #fffbeb;
  --pp-amber-border: #f59e0b;
  --pp-amber-text: #78350f;
}

:global([data-theme="dark"]) .blur-editor-backdrop {
  color-scheme: dark;
  --pp-text-primary: #f8fafc;
  --pp-text-secondary: #cbd5e1;
  --pp-surface: #131c2e;
  --pp-surface-alt: #1a253a;
  --pp-surface-hover: #263552;
  --pp-border: #334155;
  --pp-border-strong: #94a3b8;
  --pp-accent: #a21caf;
  --pp-accent-hover: #86198f;
  --pp-accent-ink: #f5b8f0;
  --pp-accent-text: #ffffff;
  --pp-selected-bg: #2e1035;
  --pp-selected-border: #c026d3;
  --pp-green-bg: #052e23;
  --pp-green-border: #10b981;
  --pp-green-text: #a7f3d0;
  --pp-red-bg: #2d0c0e;
  --pp-red-border: #f87171;
  --pp-red-text: #fecaca;
  --pp-danger-solid: #b91c1c;
  --pp-danger-solid-hover: #991b1b;
  --pp-danger-solid-text: #ffffff;
  --pp-amber-bg: #2f1f06;
  --pp-amber-border: #f59e0b;
  --pp-amber-text: #fde68a;
}

.blur-editor-dialog button:focus-visible {
  outline: 2.5px solid var(--pp-accent);
  outline-offset: 2px;
}

.blur-editor-dialog {
  width: min(1040px, 100%);
  height: min(88vh, 840px);
  max-height: calc(100dvh - 2rem);
  border-radius: 18px;
  border: 1px solid var(--pp-border, #cbd5e1);
  background: var(--pp-surface, #ffffff);
  color: var(--pp-text-primary, #0f172a);
  box-shadow: 0 24px 64px rgba(2, 6, 23, 0.45);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
}

.blur-editor-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.95rem 1.15rem;
  border-bottom: 1px solid var(--pp-border, #cbd5e1);
  background: var(--pp-surface, #ffffff);
}

.blur-editor-header-text {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.blur-editor-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.blur-editor-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--pp-text-primary, #0f172a);
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.blur-editor-photo-pill {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.14rem 0.55rem;
  border-radius: 9999px;
  background: var(--pp-selected-bg, #fdf2fc);
  color: var(--pp-accent-ink, #7a0072);
  border: 1px solid var(--pp-selected-border, #c06cb9);
}

.blur-editor-subtitle {
  margin: 0;
  font-size: 0.83rem;
  line-height: 1.4;
  color: var(--pp-text-secondary, #475569);
}

.blur-editor-close-btn {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border: 1px solid var(--pp-border, #cbd5e1);
  background: var(--pp-surface-alt, #f8fafc);
  color: var(--pp-text-primary, #0f172a);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.blur-editor-close-btn:hover:not(:disabled) {
  background: var(--pp-surface-hover, #e2e8f0);
}

.blur-editor-close-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.blur-editor-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem 0.85rem;
  padding: 0.65rem 1.15rem;
  border-bottom: 1px solid var(--pp-border, #cbd5e1);
  background: var(--pp-surface-alt, #f8fafc);
}

.blur-toolbar-group {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.blur-toolbar-group-end {
  margin-left: auto;
}

.blur-toolbar-label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--pp-text-secondary, #475569);
  margin-right: 0.15rem;
}

.blur-tool-btn,
.blur-tool-chip,
.blur-tool-icon-btn,
.blur-tool-zoom-readout {
  min-height: 34px;
  border-radius: 8px;
  border: 1px solid var(--pp-border-strong, #64748b);
  background: var(--pp-surface, #ffffff);
  color: var(--pp-text-primary, #0f172a);
  font-size: 0.8rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.blur-tool-btn {
  padding: 0.35rem 0.68rem;
}

.blur-tool-chip {
  min-width: 32px;
  padding: 0.3rem 0.5rem;
}

.blur-tool-icon-btn {
  width: 34px;
  padding: 0;
}

.blur-tool-zoom-readout {
  min-width: 52px;
  padding: 0.3rem 0.5rem;
}

.blur-tool-btn:hover:not(:disabled),
.blur-tool-chip:hover:not(:disabled),
.blur-tool-icon-btn:hover:not(:disabled),
.blur-tool-zoom-readout:hover:not(:disabled) {
  background: var(--pp-surface-hover, #e2e8f0);
}

.blur-tool-btn.is-active,
.blur-tool-chip.is-active {
  background: var(--pp-accent, #86007d);
  border-color: var(--pp-accent, #86007d);
  color: var(--pp-accent-text, #ffffff);
}

.blur-tool-btn:disabled,
.blur-tool-chip:disabled,
.blur-tool-icon-btn:disabled,
.blur-tool-zoom-readout:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.blur-editor-stage {
  flex: 1 1 auto;
  min-height: 240px;
  overflow: auto;
  background: #0b1120;
  display: grid;
  place-items: center;
  padding: 1rem;
  position: relative;
}

.blur-stage-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  text-align: center;
  max-width: 420px;
  color: #e2e8f0;
  font-size: 0.9rem;
  font-weight: 500;
}

.blur-stage-state p {
  margin: 0;
  line-height: 1.45;
}

.blur-stage-state.is-error {
  color: #fecaca;
}

.blur-spin-icon {
  animation: blur-spin 1s linear infinite;
}

@keyframes blur-spin {
  to {
    transform: rotate(360deg);
  }
}

.blur-canvas-frame {
  position: relative;
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  outline: 1px solid rgba(255, 255, 255, 0.16);
  line-height: 0;
  flex-shrink: 0;
}

.blur-editor-canvas {
  display: block;
  border-radius: 8px;
  user-select: none;
  -webkit-user-select: none;
}

.blur-editor-canvas.is-tool-rect {
  cursor: crosshair;
  touch-action: none;
}

.blur-editor-canvas.is-tool-brush {
  cursor: crosshair;
  touch-action: none;
}

.blur-editor-canvas.is-tool-pan {
  cursor: grab;
  touch-action: auto;
}

.blur-editor-canvas.is-tool-pan:active {
  cursor: grabbing;
}

.blur-compare-badge {
  position: absolute;
  top: 0.65rem;
  left: 0.65rem;
  padding: 0.28rem 0.65rem;
  border-radius: 9999px;
  background: rgba(15, 23, 42, 0.88);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.35);
  font-size: 0.76rem;
  font-weight: 600;
  line-height: 1.2;
  pointer-events: none;
}

.blur-discard-confirm {
  padding: 0.75rem 1.15rem;
  border-top: 1px solid var(--pp-amber-border, #f59e0b);
  background: var(--pp-amber-bg, #fffbeb);
  color: var(--pp-amber-text, #78350f);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.blur-discard-text {
  margin: 0;
  font-size: 0.86rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.blur-discard-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.blur-editor-error {
  margin: 0;
  padding: 0.65rem 1.15rem;
  border-top: 1px solid var(--pp-red-border, #f87171);
  background: var(--pp-red-bg, #fef2f2);
  color: var(--pp-red-text, #991b1b);
  font-size: 0.85rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.blur-editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 0.85rem 1.15rem;
  border-top: 1px solid var(--pp-border, #cbd5e1);
  background: var(--pp-surface, #ffffff);
}

.blur-footer-status {
  font-size: 0.83rem;
  color: var(--pp-text-secondary, #475569);
}

.blur-status-count {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-weight: 600;
  color: var(--pp-green-text, #065f46);
}

.blur-footer-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  margin-left: auto;
}

.blur-btn-secondary,
.blur-btn-primary,
.blur-btn-danger {
  min-height: 40px;
  padding: 0.5rem 1rem;
  border-radius: var(--pp-btn-radius, 10px);
  font-size: 0.88rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  cursor: pointer;
}

.blur-btn-secondary {
  border: 1px solid var(--pp-border-strong, #64748b);
  background: var(--pp-surface, #ffffff);
  color: var(--pp-text-primary, #0f172a);
}

.blur-btn-secondary:hover:not(:disabled) {
  background: var(--pp-surface-hover, #e2e8f0);
}

.blur-btn-primary {
  border: 1px solid var(--pp-accent, #86007d);
  background: var(--pp-accent, #86007d);
  color: var(--pp-accent-text, #ffffff);
}

.blur-btn-primary:hover:not(:disabled) {
  background: var(--pp-accent-hover, #6a0063);
  border-color: var(--pp-accent-hover, #6a0063);
}

.blur-btn-danger {
  border: 1px solid var(--pp-danger-solid, #b91c1c);
  background: var(--pp-danger-solid, #b91c1c);
  color: var(--pp-danger-solid-text, #ffffff);
}

.blur-btn-danger:hover:not(:disabled) {
  background: var(--pp-danger-solid-hover, #991b1b);
  border-color: var(--pp-danger-solid-hover, #991b1b);
}

.blur-btn-secondary:disabled,
.blur-btn-primary:disabled,
.blur-btn-danger:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .blur-editor-backdrop {
    padding: 0;
  }

  .blur-editor-dialog {
    width: 100%;
    height: 100dvh;
    max-height: 100dvh;
    border-radius: 0;
    border: none;
  }

  .blur-toolbar-group-end {
    margin-left: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .blur-spin-icon {
    animation: none;
  }
}
</style>
