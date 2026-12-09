<template>
  <section class="partner-resolve-box" aria-labelledby="partner-resolve-title">
    <h4 id="partner-resolve-title" class="box-section-title resolve-box-heading">
      <PanelIcon name="check-circle" :size="17" />
      <span>Informar correção à população</span>
    </h4>
    <p class="partner-resolve-hint">
      A foto e a descrição ficarão públicas no mapa como comprovação da correção e avisos por e-mail serão enviados aos cidadãos inscritos.
    </p>

    <!-- ETAPA 1: preenchimento -->
    <template v-if="step === 'edit'">
      <div class="partner-photo-upload-area" role="group" aria-labelledby="partner-photo-label">
        <span id="partner-photo-label" class="field-label">Foto do local corrigido *</span>

        <div v-if="isProcessingPhoto" class="partner-photo-processing" role="status">
          <div class="spinner-circle" aria-hidden="true"></div>
          <span>Verificando e ocultando placas e rostos na foto (LGPD)...</span>
        </div>

        <div v-else-if="photoWebp" class="partner-photo-preview-box">
          <button
            type="button"
            class="photo-img-button partner-preview-img-btn"
            aria-label="Ampliar prévia da foto do local corrigido"
            @click="openPreviewLightbox"
          >
            <img
              :src="photoWebp"
              alt="Prévia da foto do local corrigido que será publicada"
              class="partner-photo-preview-img"
            />
          </button>
          <div class="partner-preview-actions">
            <button type="button" class="btn-cancel-edit" @click="openPreviewLightbox">
              <PanelIcon name="zoom-in" :size="15" />
              <span>Ampliar foto</span>
            </button>
            <button
              ref="changePhotoBtnRef"
              type="button"
              class="btn-cancel-edit"
              :disabled="isSubmitting"
              @click="clearPhoto"
            >
              <PanelIcon name="refresh" :size="15" />
              <span>Trocar foto</span>
            </button>
          </div>
        </div>

        <div v-else class="partner-upload-buttons">
          <button
            ref="firstUploadBtnRef"
            type="button"
            class="btn-partner-upload"
            :disabled="isSubmitting"
            :aria-describedby="photoError ? 'partner-photo-error' : undefined"
            @click="showCamera = true"
          >
            <PanelIcon name="camera" :size="17" />
            <span>Tirar foto agora</span>
          </button>

          <button
            type="button"
            class="btn-partner-upload"
            :disabled="isSubmitting"
            :aria-describedby="photoError ? 'partner-photo-error' : undefined"
            @click="fileInputRef?.click()"
          >
            <PanelIcon name="image" :size="17" />
            <span>Escolher da galeria</span>
          </button>

          <input
            ref="fileInputRef"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="sr-only"
            tabindex="-1"
            aria-hidden="true"
            @change="handleFileSelected"
          />
        </div>

        <!-- F2 (P0): erro explícito e botão Tentar novamente quando a proteção LGPD falha -->
        <div v-if="photoError" id="partner-photo-error" class="photo-error-alert" role="alert">
          <div class="photo-error-copy">
            <PanelIcon name="shield-alert" :size="17" />
            <span>{{ photoError }}</span>
          </div>
          <button
            v-if="canRetryPrivacyCheck && pendingRawFile"
            type="button"
            class="btn-retry-load"
            :disabled="isProcessingPhoto"
            @click="retryPrivacyCheck"
          >
            <PanelIcon name="refresh" :size="14" />
            <span>Tentar novamente</span>
          </button>
        </div>
      </div>

      <div class="form-field">
        <label for="partner-resolve-desc" class="field-label">O que foi feito *</label>
        <p id="partner-resolve-desc-hint" class="partner-field-hint">
          Informe o que foi feito, quem executou e, se houver, o número da ordem de serviço.
        </p>
        <textarea
          id="partner-resolve-desc"
          ref="descriptionRef"
          v-model="description"
          rows="4"
          :maxlength="MAX_DESCRIPTION"
          placeholder="Ex.: rampa reconstruída com piso tátil pela equipe de obras (OS 1234)."
          class="field-input partner-textarea"
          :aria-invalid="descriptionError ? 'true' : 'false'"
          :aria-describedby="descriptionDescribedBy"
          :disabled="isSubmitting || isProcessingPhoto"
          @blur="hasTouchedDescription = true"
        ></textarea>
        <p
          id="partner-resolve-desc-counter"
          class="partner-char-counter tabular-nums"
          :class="{ 'is-short': (hasTouchedDescription || submitAttempted) && trimmedLength < MIN_DESCRIPTION }"
        >
          {{ trimmedLength }} de {{ MAX_DESCRIPTION }} caracteres
          <template v-if="trimmedLength < MIN_DESCRIPTION">(mínimo {{ MIN_DESCRIPTION }})</template>
        </p>
        <p v-if="descriptionError" id="partner-resolve-desc-error" class="field-error" role="alert">
          {{ descriptionError }}
        </p>
      </div>

      <p v-if="generalError" class="login-error-alert" role="alert">
        {{ generalError }}
      </p>

      <button
        ref="mainButtonRef"
        type="button"
        class="btn-action btn-action-positive btn-confirm-partner-resolve"
        :disabled="isSubmitting || isProcessingPhoto"
        @click="goToConfirmation"
      >
        Revisar e enviar comprovação
      </button>
    </template>

    <!-- ETAPA 2: confirmação em linha (sem confirm() nativo) -->
    <div
      v-else
      class="partner-confirm-box"
      role="group"
      aria-labelledby="partner-confirm-title"
      @keydown.esc.prevent="backToEdit"
    >
      <h5 id="partner-confirm-title" ref="confirmHeadingRef" class="partner-confirm-title" tabindex="-1">
        Confira antes de publicar
      </h5>
      <div class="partner-confirm-body">
        <button
          type="button"
          class="photo-img-button partner-confirm-thumb-btn"
          aria-label="Ampliar foto do local corrigido que será publicada"
          @click="openPreviewLightbox"
        >
          <img
            :src="photoWebp"
            alt="Foto do local corrigido que será publicada"
            class="partner-confirm-thumb"
          />
        </button>
        <div class="partner-confirm-text">
          <p class="partner-confirm-label">Descrição que será publicada</p>
          <p class="partner-confirm-desc">{{ description.trim() }}</p>
        </div>
      </div>
      <!-- F4: aviso explícito sobre disparo irreversível de e-mails -->
      <p class="partner-confirm-notice">
        <PanelIcon name="mail" :size="17" />
        <span>
          Ao confirmar, esta foto e esta descrição ficarão públicas no mapa, a ocorrência passará a aparecer como corrigida e <strong>avisos irreversíveis por e-mail serão enviados automaticamente</strong> aos cidadãos inscritos em “Me avise quando resolver”.
        </span>
      </p>

      <p v-if="generalError" class="login-error-alert" role="alert">
        {{ generalError }}
      </p>

      <div class="partner-confirm-actions">
        <button
          ref="confirmBackBtnRef"
          type="button"
          class="btn-cancel-edit btn-confirm-back"
          :disabled="isSubmitting"
          @click="backToEdit"
        >
          Voltar e editar
        </button>
        <button
          type="button"
          class="btn-action btn-action-positive btn-confirm-publish"
          :disabled="isSubmitting"
          :aria-busy="isSubmitting ? 'true' : 'false'"
          @click="submit"
        >
          <span v-if="isSubmitting">Publicando...</span>
          <span v-else>Confirmar e publicar</span>
        </button>
      </div>
    </div>

    <MulteiCameraCapture
      v-if="showCamera"
      @photo-taken="handleCameraPhotoTaken"
      @cancel="showCamera = false"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import type { ReportedIncident } from '~/types';
import { initializeGeminiClient, analyzeIncidentImage } from '~/services/geminiRemote';
import {
  prepareImageForGemini,
  blurSensitiveContentAndCompress,
  resizeImageForServer
} from '~/services/imageProcessor';
import { resolveUrbanIncidentByPartnerInFirebase } from '~/services/firebaseService';
import { useMulteiPanelShared } from '~/composables/useMulteiPanelShared';
import PanelIcon from '../PanelIcon.vue';

export interface PartnerResolveDraft {
  photoWebp: string;
  description: string;
}

const props = defineProps<{
  incident: ReportedIncident;
  initialDraft?: PartnerResolveDraft;
}>();

const emit = defineEmits<{
  (e: 'resolved', updated: ReportedIncident): void;
  (e: 'under-review'): void;
  (e: 'draft-change', draft: PartnerResolveDraft): void;
}>();

const MIN_DESCRIPTION = 20;
const MAX_DESCRIPTION = 300;
const UNDER_REVIEW_MESSAGE =
  'Aguardando moderação da Vale PcD; não é possível informar correção enquanto a ocorrência está em revisão.';
const PRIVACY_BLOCK_MESSAGE =
  'Não foi possível verificar rostos e placas na foto. Para proteger a privacidade (LGPD), o envio fica bloqueado até que a verificação automática seja concluída.';

const { userProfile, announceSr, openPanelLightbox } = useMulteiPanelShared();

// Análise por IA feita no servidor (/api/multei/ia): a chave do Gemini não fica no navegador
const geminiClient = initializeGeminiClient();

const step = ref<'edit' | 'confirm'>('edit');
const showCamera = ref(false);
const isProcessingPhoto = ref(false);
const isSubmitting = ref(false);
const photoWebp = ref(props.initialDraft?.photoWebp || '');
const description = ref(props.initialDraft?.description || '');
const hasTouchedDescription = ref(Boolean(props.initialDraft?.description));
const submitAttempted = ref(false);
const pendingRawFile = ref<File | null>(null);
const canRetryPrivacyCheck = ref(false);
const photoError = ref('');
const descriptionError = ref('');
const generalError = ref('');

const fileInputRef = ref<HTMLInputElement | null>(null);
const firstUploadBtnRef = ref<HTMLButtonElement | null>(null);
const changePhotoBtnRef = ref<HTMLButtonElement | null>(null);
const descriptionRef = ref<HTMLTextAreaElement | null>(null);
const mainButtonRef = ref<HTMLButtonElement | null>(null);
const confirmHeadingRef = ref<HTMLElement | null>(null);
const confirmBackBtnRef = ref<HTMLButtonElement | null>(null);

watch([photoWebp, description], ([nextPhoto, nextDesc]) => {
  emit('draft-change', { photoWebp: nextPhoto, description: nextDesc });
  if (submitAttempted.value && descriptionError.value && nextDesc.trim().length >= MIN_DESCRIPTION) {
    descriptionError.value = '';
  }
});

const trimmedLength = computed(() => description.value.trim().length);

const descriptionDescribedBy = computed(() =>
  [
    'partner-resolve-desc-hint',
    'partner-resolve-desc-counter',
    descriptionError.value ? 'partner-resolve-desc-error' : ''
  ]
    .filter(Boolean)
    .join(' ')
);

const openPreviewLightbox = () => {
  if (!photoWebp.value) return;
  openPanelLightbox(
    [
      {
        url: photoWebp.value,
        alt: 'Prévia da foto do local corrigido que será publicada',
        caption: 'Prévia da comprovação de correção'
      }
    ],
    0
  );
};

const clearPhoto = async () => {
  photoWebp.value = '';
  pendingRawFile.value = null;
  canRetryPrivacyCheck.value = false;
  photoError.value = '';
  await nextTick();
  firstUploadBtnRef.value?.focus();
};

// F2 (P0): bloqueia o envio quando a verificação automática de rostos e placas não pode ser concluída
const processPhoto = async (file: File) => {
  pendingRawFile.value = file;
  canRetryPrivacyCheck.value = false;
  photoWebp.value = '';
  isProcessingPhoto.value = true;
  photoError.value = '';
  generalError.value = '';
  try {
    const optimizedBase64 = await prepareImageForGemini(file);

    if (!geminiClient) {
      photoError.value = PRIVACY_BLOCK_MESSAGE;
      canRetryPrivacyCheck.value = true;
      announceSr(photoError.value);
      return;
    }

    const analysis = await analyzeIncidentImage(geminiClient, optimizedBase64, 'urbana');
    if (analysis.apiError) {
      photoError.value = PRIVACY_BLOCK_MESSAGE;
      canRetryPrivacyCheck.value = true;
      announceSr(photoError.value);
      return;
    }

    if (analysis.isAiGenerated) {
      pendingRawFile.value = null;
      photoError.value =
        'Fotos geradas por inteligência artificial não são aceitas. Envie uma foto real tirada no local.';
      announceSr(photoError.value);
      return;
    }
    if (!analysis.isAppropriate) {
      pendingRawFile.value = null;
      photoError.value = 'A imagem enviada contém conteúdo impróprio e não pôde ser aceita.';
      announceSr(photoError.value);
      return;
    }

    const plates = analysis.plates || [];
    const faces = analysis.faces || [];
    photoWebp.value = await blurSensitiveContentAndCompress(optimizedBase64, plates, faces);
    pendingRawFile.value = null;
    canRetryPrivacyCheck.value = false;
    announceSr('Foto verificada e pronta para envio.');
    await nextTick();
    changePhotoBtnRef.value?.focus();
  } catch {
    photoWebp.value = '';
    photoError.value = PRIVACY_BLOCK_MESSAGE;
    canRetryPrivacyCheck.value = true;
    announceSr(photoError.value);
  } finally {
    isProcessingPhoto.value = false;
  }
};

const retryPrivacyCheck = async () => {
  if (!pendingRawFile.value || isProcessingPhoto.value) return;
  await processPhoto(pendingRawFile.value);
};

const handleFileSelected = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input?.files?.[0];
  if (file) await processPhoto(file);
  if (input) input.value = '';
};

const handleCameraPhotoTaken = async (file: File) => {
  showCamera.value = false;
  if (file) await processPhoto(file);
};

const validate = (): boolean => {
  submitAttempted.value = true;
  if (!photoWebp.value) {
    photoError.value = canRetryPrivacyCheck.value
      ? PRIVACY_BLOCK_MESSAGE
      : 'Envie uma foto verificada que mostre o local já corrigido.';
  } else {
    photoError.value = '';
  }

  const missing = MIN_DESCRIPTION - trimmedLength.value;
  if (trimmedLength.value === 0) {
    descriptionError.value = `Descreva o que foi feito (mínimo de ${MIN_DESCRIPTION} caracteres).`;
  } else if (missing > 0) {
    descriptionError.value = `A descrição precisa ter pelo menos ${MIN_DESCRIPTION} caracteres. Faltam ${missing}.`;
  } else {
    descriptionError.value = '';
  }
  return !photoError.value && !descriptionError.value;
};

const goToConfirmation = async () => {
  generalError.value = '';
  if (props.incident?.em_revisao_denuncia) {
    generalError.value = UNDER_REVIEW_MESSAGE;
    return;
  }
  if (!validate()) {
    await nextTick();
    if (photoError.value) {
      firstUploadBtnRef.value?.focus();
    } else {
      descriptionRef.value?.focus();
    }
    return;
  }
  step.value = 'confirm';
  await nextTick();
  confirmBackBtnRef.value?.focus();
};

const backToEdit = async () => {
  if (isSubmitting.value) return;
  step.value = 'edit';
  generalError.value = '';
  await nextTick();
  mainButtonRef.value?.focus();
};

const submit = async () => {
  const current = props.incident;
  if (!current?.id || isSubmitting.value || isProcessingPhoto.value) return;
  if (!validate()) {
    await backToEdit();
    return;
  }

  generalError.value = '';
  isSubmitting.value = true;
  try {
    const partnerLabel = userProfile.value?.nomeCompleto
      ? `${userProfile.value.nomeCompleto}${userProfile.value.cidade ? ` (${userProfile.value.cidade})` : ''}`
      : userProfile.value?.email || '';

    const serverPhoto = await resizeImageForServer(photoWebp.value);
    const res = await resolveUrbanIncidentByPartnerInFirebase({
      ocorrenciaId: current.id,
      foto: serverPhoto,
      descricao: description.value.trim(),
      resolvidoPor: partnerLabel,
      incident: current
    });

    emit('resolved', {
      ...current,
      resolvido: true,
      status_resolucao: 'resolvido',
      resolvido_em_validacao: false,
      foto_resolucao: res.fotoResolucaoUrl,
      descricao_resolucao: res.descricaoResolucao,
      data_resolucao: res.dataResolucao,
      resolvido_por: partnerLabel
    });
  } catch (err: any) {
    if (err?.code === 'UNDER_REPORT_REVIEW') {
      generalError.value = UNDER_REVIEW_MESSAGE;
      emit('under-review');
    } else {
      generalError.value =
        'Não foi possível publicar a correção agora. Verifique sua conexão e tente novamente.';
    }
    announceSr(generalError.value);
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<style scoped>
.partner-resolve-box {
  background: var(--pp-surface-alt);
  border: 1.5px solid var(--pp-green-border);
  border-radius: 16px;
  padding: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.resolve-box-heading {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
}

.partner-resolve-hint,
.partner-field-hint {
  margin: 0;
  font-size: 0.86rem;
  color: var(--pp-text-secondary);
  line-height: 1.45;
}

.partner-photo-upload-area {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.partner-photo-processing {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--pp-text-primary);
}

.partner-photo-preview-box {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.partner-preview-img-btn {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--pp-border);
}

.partner-photo-preview-img {
  width: 100%;
  max-height: 240px;
  object-fit: contain;
  background: #0f172a;
  display: block;
}

.partner-preview-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.partner-upload-buttons {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
}

.btn-partner-upload {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.65rem 0.9rem;
  border-radius: var(--pp-btn-radius);
  border: 1.5px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-partner-upload:hover:not(:disabled) {
  border-color: var(--pp-accent);
  background: var(--pp-surface-hover);
}

.photo-error-alert {
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: var(--pp-red-bg);
  border: 1.5px solid var(--pp-red-border);
  color: var(--pp-red-text);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
  font-size: 0.85rem;
  font-weight: 600;
  line-height: 1.45;
}

.photo-error-copy {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
}

.partner-textarea {
  resize: vertical;
}

.partner-char-counter {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--pp-text-secondary);
}

.partner-char-counter.is-short {
  color: var(--pp-amber-text);
  font-weight: 600;
}

.field-error {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--pp-red-text);
}

.btn-confirm-partner-resolve,
.btn-confirm-publish {
  align-items: center;
  text-align: center;
}

.partner-confirm-box {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.partner-confirm-title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.partner-confirm-body {
  display: flex;
  gap: 0.85rem;
  align-items: flex-start;
}

.partner-confirm-thumb-btn {
  width: 120px;
  flex: 0 0 auto;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--pp-border);
}

.partner-confirm-thumb {
  width: 120px;
  height: 120px;
  object-fit: cover;
  display: block;
}

.partner-confirm-text {
  min-width: 0;
}

.partner-confirm-label {
  margin: 0 0 0.2rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.partner-confirm-desc {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.45;
  color: var(--pp-text-primary);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.partner-confirm-notice {
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: var(--pp-amber-bg);
  border: 1.5px solid var(--pp-amber-border);
  color: var(--pp-amber-text);
  font-size: 0.86rem;
  font-weight: 500;
  line-height: 1.45;
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
}

.partner-confirm-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.65rem;
}

.btn-confirm-back {
  min-height: 42px;
  padding: 0.55rem 1.05rem;
  border-radius: var(--pp-btn-radius);
}

@media (max-width: 960px) {
  .partner-upload-buttons {
    grid-template-columns: minmax(0, 1fr);
  }

  .partner-confirm-actions {
    flex-direction: column-reverse;
  }

  .partner-confirm-actions button {
    width: 100%;
    justify-content: center;
  }

  .partner-confirm-body {
    flex-direction: column;
  }
}
</style>
