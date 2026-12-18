<template>
  <div class="modal-backdrop">
    <div
      ref="modalCardRef"
      class="modal-card"
      :class="{
        'is-step-success': step === 'success'
      }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-incident-modal-title"
    >
      <!-- Cabeçalho fixo + Stepper compacto (F30, F51) -->
      <div class="modal-header" :inert="hasActiveSubOverlay || undefined">
        <div class="modal-title-group">
          <MulteiIcon v-if="modalTitleIconName" :name="modalTitleIconName" :size="20" class="modal-title-ico" />
          <h2 id="create-incident-modal-title" class="modal-title">{{ modalTitle }}</h2>
        </div>
        <button
          type="button"
          class="btn-close"
          :aria-label="isAnalyzing ? 'Cancelar análise e fechar' : 'Fechar'"
          :disabled="isSaving && !canForceCancelSave"
          @click="handleHeaderClose"
        >
          <MulteiIcon name="x" :size="20" />
        </button>
      </div>

      <ol
        v-if="isGpsEnabled && step !== 'success'"
        class="wizard-stepper"
        aria-label="Progresso do registro"
        :inert="hasActiveSubOverlay || undefined"
      >
        <li
          class="wizard-step"
          :class="{ 'is-active': activeWizardStep === 1, 'is-done': activeWizardStep > 1 }"
          :aria-current="activeWizardStep === 1 ? 'step' : undefined"
        >
          <span class="wizard-step-num" aria-hidden="true">{{ activeWizardStep > 1 ? '✓' : '1' }}</span>
          <span>Foto</span>
        </li>
        <li
          class="wizard-step"
          :class="{ 'is-active': activeWizardStep === 2, 'is-done': activeWizardStep > 2 }"
          :aria-current="activeWizardStep === 2 ? 'step' : undefined"
        >
          <span class="wizard-step-num" aria-hidden="true">{{ activeWizardStep > 2 ? '✓' : '2' }}</span>
          <span>Revisão</span>
        </li>
        <li
          class="wizard-step"
          :class="{ 'is-done': activeWizardStep === 3, 'is-active': activeWizardStep === 3 }"
          :aria-current="activeWizardStep === 3 ? 'step' : undefined"
        >
          <span class="wizard-step-num" aria-hidden="true">{{ activeWizardStep === 3 ? '✓' : '3' }}</span>
          <span>Pronto</span>
        </li>
      </ol>

      <!-- Inputs de galeria sempre montados para acionamento direto da câmera 2 toques (F17) -->
      <input
        ref="galleryInputRef"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="hidden-file-input"
        tabindex="-1"
        aria-hidden="true"
        @change="handleFileSelected"
      />
      <input
        ref="secondGalleryInputRef"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="hidden-file-input"
        tabindex="-1"
        aria-hidden="true"
        @change="handleSecondFileSelected"
      />

      <!-- Bloqueio: Exige GPS Ativo para registrar a ocorrência -->
      <div v-if="!isGpsEnabled && step !== 'success'" class="step-gps-required" :inert="hasActiveSubOverlay || undefined">
        <div class="gps-required-hero">
          <div class="gps-required-icon" aria-hidden="true">
            <MulteiIcon name="map-pin" :size="30" />
          </div>
          <h3 class="gps-required-title">Ative seu GPS para registrar a ocorrência</h3>
          <p class="gps-required-desc">
            Para validar que o registro está sendo feito no local (raio de 200 m), ative o GPS antes de continuar.
          </p>
        </div>

        <MulteiGpsDeniedHelp
          v-if="gpsPermissionDenied"
          :is-retrying="isActivatingGpsForReport"
          dismissible
          dismiss-label="Voltar ao mapa"
          @retry="handleActivateGpsForReport"
          @dismiss="emit('close')"
        />
        <div v-else-if="gpsActivationError" class="gps-required-error" role="alert">
          {{ gpsActivationError }}
        </div>

        <button
          v-if="!gpsPermissionDenied"
          type="button"
          class="btn btn-primary btn-activate-gps-modal"
          :disabled="isActivatingGpsForReport"
          @click="handleActivateGpsForReport"
        >
          <MulteiIcon :name="isActivatingGpsForReport ? 'clock' : 'map-pin'" :size="18" />
          <span>{{ isActivatingGpsForReport ? 'Obtendo localização GPS...' : 'Ativar GPS e abrir câmera' }}</span>
        </button>

        <p class="civic-purpose-note">
          Registro anônimo para gerar dados de fiscalização — não emite multa oficial.
        </p>

        <details class="gps-why-accordion">
          <summary class="gps-why-summary">
            <span class="gps-why-summary-text">
              <MulteiIcon name="shield" :size="16" />
              <span>Por que precisamos do GPS ativo durante o registro?</span>
            </span>
            <MulteiIcon name="chevron-down" :size="16" class="gps-why-chevron" />
          </summary>
          <div class="gps-why-body">
            <ul class="gps-why-list">
              <li>
                <strong>Validação de autenticidade:</strong> Cruzamos a posição atual do aparelho com os dados da imagem para indicar se a foto foi registrada diretamente no local.
              </li>
              <li>
                <strong>Prevenção de registros falsos:</strong> O GPS delimita um raio máximo de 200 metros para evitar cadastros indevidos feitos à distância.
              </li>
              <li>
                <strong>100% anônimo e sem rastreamento:</strong> As coordenadas servem apenas para posicionar o pino no mapa. Não coletamos dados pessoais nem acompanhamos seus deslocamentos.
              </li>
            </ul>
          </div>
        </details>
      </div>

      <!-- Etapa opcional: Escolha manual do Tipo de Ocorrência -->
      <div v-else-if="step === 'category'" class="step-category" :inert="hasActiveSubOverlay || undefined">
        <div v-if="!isLocationInBrazil" class="alert alert-error mb-4" role="alert">
          <MulteiIcon name="alert-triangle" :size="16" />
          <span>{{ OUTSIDE_BRAZIL_ERROR_MSG }}</span>
        </div>
        <p class="step-desc">
          Selecione o tipo de ocorrência ou abra a câmera direto para a IA identificar automaticamente:
        </p>

        <div class="category-options">
          <button
            type="button"
            class="btn-category is-traffic"
            :disabled="!isLocationInBrazil"
            @click="handleSelectCategory('infracao_veicular')"
          >
            <span class="category-icon" aria-hidden="true">
              <MulteiIcon name="car" :size="24" />
            </span>
            <div class="category-info">
              <strong class="category-title">Infração de trânsito</strong>
              <span class="category-sub">Vaga exclusiva sem credencial, área zebrada, rampa obstruída ou faixa de pedestres</span>
            </div>
            <MulteiIcon name="arrow-right" :size="18" class="category-arrow" />
          </button>

          <button
            type="button"
            class="btn-category is-urban"
            :disabled="!isLocationInBrazil"
            @click="handleSelectCategory('urbana')"
          >
            <span class="category-icon" aria-hidden="true">
              <MulteiIcon name="alert-triangle" :size="24" />
            </span>
            <div class="category-info">
              <strong class="category-title">Mobilidade urbana</strong>
              <span class="category-sub">Calçadas irregulares, rampas quebradas, piso tátil ou obstáculos</span>
            </div>
            <MulteiIcon name="arrow-right" :size="18" class="category-arrow" />
          </button>
        </div>

        <p class="civic-purpose-note">
          Registro anônimo para gerar dados de fiscalização — não emite multa oficial.
        </p>
      </div>

      <!-- Etapa 1: Captura / Upload da Foto -->
      <div v-if="isGpsEnabled && step === 'upload'" class="step-upload" :inert="hasActiveSubOverlay || undefined">
        <div class="preview-natureza-row" role="region" aria-label="Tipo de ocorrência selecionado">
          <div class="preview-natureza-info">
            <span class="preview-natureza-label">
              {{ isAutoCategoryMode ? 'Tipo de ocorrência' : 'Tipo selecionado' }}
            </span>
            <span
              class="verification-photo-badge"
              :class="isAutoCategoryMode ? 'is-auto' : (selectedNatureza === 'urbana' ? 'is-urbana' : 'is-traffic')"
            >
              <MulteiIcon :name="isAutoCategoryMode ? 'shield-check' : (selectedNatureza === 'urbana' ? 'alert-triangle' : 'car')" :size="14" />
              <span>{{ isAutoCategoryMode ? 'Identificação automática (IA)' : (selectedNatureza === 'urbana' ? 'Mobilidade urbana' : 'Infração de trânsito') }}</span>
            </span>
          </div>
          <button type="button" class="btn-switch-natureza-inline" @click="step = 'category'">
            <MulteiIcon name="arrows-swap" :size="14" />
            <span>{{ isAutoCategoryMode ? 'Escolher manualmente' : 'Alterar tipo' }}</span>
          </button>
        </div>

        <div v-if="!isLocationInBrazil" class="alert alert-error mb-4" role="alert">
          <MulteiIcon name="alert-triangle" :size="16" />
          <span>{{ OUTSIDE_BRAZIL_ERROR_MSG }}</span>
        </div>

        <p class="step-desc">
          {{ isAutoCategoryMode ? 'Fotografe na vertical (9:16) ou escolha uma imagem da galeria. A IA identifica o tipo e desfoca placas e rostos.' : (selectedNatureza === 'urbana' ? 'Fotografe ou envie uma imagem do problema de mobilidade urbana.' : 'Fotografe ou envie uma imagem da infração de trânsito.') }}
        </p>

        <div class="upload-actions">
          <button
            type="button"
            class="btn-upload btn-camera is-primary-upload"
            :disabled="!isLocationInBrazil"
            @click="openCameraForFirstPhoto"
          >
            <MulteiIcon name="camera" :size="26" />
            <span class="btn-label">Tirar foto agora</span>
            <span class="btn-sublabel">Recomendado · vertical 9:16 com maior confiabilidade</span>
          </button>

          <button
            type="button"
            class="btn-upload btn-gallery"
            :disabled="!isLocationInBrazil"
            @click="triggerGalleryPicker"
          >
            <MulteiIcon name="image" :size="22" />
            <span class="btn-label">Escolher da galeria</span>
          </button>
        </div>

        <p class="civic-purpose-note">
          Registro anônimo para gerar dados de fiscalização — não emite multa oficial.
        </p>

        <p class="privacy-note">
          <strong>Privacidade:</strong> suas fotos são analisadas por IA para desfocar placas e rostos antes de qualquer gravação. Nenhum dado pessoal seu é armazenado.
        </p>
      </div>

      <!-- Câmera ao vivo em tela cheia (9:16 vertical direta em 2 toques — F17, F23, F36) -->
      <MulteiCameraCapture
        v-if="isGpsEnabled && showCamera"
        :show-gallery="true"
        :show-type-hint="!isCapturingSecondPhoto"
        :badge-text="isCapturingSecondPhoto ? '2ª foto · Vertical 9:16' : 'Vertical 9:16 · 1/3'"
        :hint-text="isCapturingSecondPhoto ? 'Mostre a frente do veículo com o painel e a placa dianteira legível.' : 'Mostre o veículo ou obstáculo e a sinalização. Mantenha-se seguro.'"
        @photo-taken="handlePhotoTaken"
        @open-gallery="handleOpenGalleryFromCamera"
        @choose-category="handleChooseCategoryFromCamera"
        @cancel="handleCameraCancel"
      />

      <!-- Opt-in explícito do Anúncio Premiado (após 2 ocorrências salvas ou 4 análises livres — F4, F5) -->
      <div v-if="isGpsEnabled && step === 'ad-optin'" class="step-error step-ad-optin" :inert="hasActiveSubOverlay || undefined">
        <div class="optin-icon-badge" aria-hidden="true">
          <MulteiIcon name="play-circle" :size="30" />
        </div>
        <span class="optin-eyebrow">
          {{ pendingAdReason === 'saved' ? '2 ocorrências salvas atingidas' : '4 análises livres utilizadas' }}
        </span>
        <h3 class="error-heading">Assista a um anúncio curto para liberar esta análise</h3>
        <p class="error-explanation" role="status">
          Cada foto passa por IA para ocultar placas e rostos. Para manter o Multei gratuito, você tem
          <strong>2 ocorrências salvas</strong> ou <strong>4 análises livres por dia</strong> (salvas ou não, com reinício à 01h) e um anúncio curto libera o próximo ciclo.
        </p>
        <div class="modal-actions mt-4">
          <button
            type="button"
            class="btn btn-primary"
            :disabled="isAdLoadingOnClick"
            :aria-busy="isAdLoadingOnClick ? 'true' : undefined"
            @click="handleConfirmWatchRewardedAd"
          >
            <MulteiIcon name="play-circle" :size="18" />
            <span>{{ isAdLoadingOnClick ? 'Carregando anúncio...' : 'Assistir anúncio e analisar' }}</span>
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isAdLoadingOnClick"
            @click="handleCancelAdOptIn"
          >
            Voltar
          </button>
        </div>
      </div>

      <!-- Anúncio premiado fechado antes da recompensa -->
      <div v-if="isGpsEnabled && step === 'ad-required'" class="step-error step-ad-required" :inert="hasActiveSubOverlay || undefined">
        <div class="optin-icon-badge is-warn" aria-hidden="true">
          <MulteiIcon name="alert-triangle" :size="28" />
        </div>
        <h3 class="error-heading">Análise ainda não liberada</h3>
        <p class="error-explanation" role="status">
          O anúncio foi fechado antes da conclusão. Sua foto continua pronta — assista até o final para iniciar a análise de privacidade.
        </p>
        <div class="modal-actions mt-4">
          <button
            type="button"
            class="btn btn-primary"
            :disabled="isAdLoadingOnClick"
            :aria-busy="isAdLoadingOnClick ? 'true' : undefined"
            @click="handleConfirmWatchRewardedAd"
          >
            <MulteiIcon name="play-circle" :size="18" />
            <span>{{ isAdLoadingOnClick ? 'Carregando anúncio...' : 'Assistir anúncio e analisar' }}</span>
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isAdLoadingOnClick"
            @click="handleCancelAdOptIn"
          >
            Cancelar e voltar
          </button>
        </div>
      </div>

      <!-- Etapa 2: Análise calma da imagem (sem grade cibernética / laser — F28, F46) -->
      <div v-if="isGpsEnabled && step === 'analyzing'" class="step-analyzing" :inert="hasActiveSubOverlay || undefined">
        <div class="analyzing-calm-frame">
          <img
            v-if="rawPreviewUrl"
            :src="rawPreviewUrl"
            alt="Foto selecionada aguardando verificação"
            class="analyzing-preview-img"
          />
          <div v-else class="analyzing-preview-placeholder">
            <LoadingSpinner />
          </div>
        </div>

        <div class="analyzing-details">
          <div class="analyzing-status-live" role="status" aria-live="polite">
            <MulteiIcon name="shield-check" :size="18" class="analyzing-status-ico" />
            <p class="analyzing-text">{{ analyzingStatusText }}</p>
          </div>

          <div class="analyzing-progress-bar" aria-hidden="true">
            <div class="analyzing-progress-fill"></div>
          </div>

          <p class="analyzing-sub">
            {{ isAutoCategoryMode ? 'Identificando o tipo de ocorrência, segurança e dados sensíveis...' : (selectedNatureza === 'urbana' ? 'Avaliando a via pública, segurança e dados sensíveis...' : 'Avaliando o veículo, segurança e dados sensíveis...') }}
          </p>

          <button type="button" class="btn btn-secondary btn-cancel-analysis" @click="cancelAnalysis">
            Cancelar análise
          </button>
        </div>
      </div>

      <!-- Erro de Validação ou Instabilidade de IA -->
      <div v-if="isGpsEnabled && step === 'error'" class="step-error" :inert="hasActiveSubOverlay || undefined">
        <div class="optin-icon-badge is-danger" aria-hidden="true">
          <MulteiIcon :name="isTimeoutError ? 'clock' : 'alert-triangle'" :size="28" />
        </div>
        <h3 class="error-heading" :class="{ 'is-api-error': isApiError }">
          {{ isTimeoutError ? 'A análise demorou demais' : (isApiError ? 'Instabilidade no serviço de IA' : 'Foto não aceita') }}
        </h3>
        <p class="error-explanation" role="alert">{{ errorMessage }}</p>

        <div class="modal-actions mt-4">
          <button v-if="isApiError && lastSelectedFile" type="button" class="btn btn-primary" @click="handleRetry">
            <MulteiIcon name="refresh" :size="16" />
            <span>Tentar novamente</span>
          </button>
          <button
            v-else-if="canReanalyzeRejectedPhoto && lastSelectedFile"
            type="button"
            class="btn btn-primary"
            @click="handleReanalyzeRejectedPhoto"
          >
            <MulteiIcon name="refresh" :size="16" />
            <span>Analisar novamente</span>
          </button>
          <button type="button" class="btn btn-secondary" @click="resetToUpload(true)">
            {{ (isApiError || canReanalyzeRejectedPhoto) && lastSelectedFile ? 'Escolher outra foto' : 'Tentar outra foto' }}
          </button>
        </div>
      </div>

      <!-- Etapa 3: Preview Anonimizado e Ajuste de Localização -->
      <div v-if="isGpsEnabled && step === 'preview'" class="step-preview">
        <div class="preview-body-inner" :inert="hasActiveSubOverlay || undefined">
          <div v-if="showRestartConfirm" class="restart-confirm-banner" role="alertdialog" aria-labelledby="restart-confirm-text">
            <p id="restart-confirm-text" class="restart-confirm-text">
              {{ discardIntent === 'close' ? 'Descartar esta foto e sair do registro?' : 'Descartar as fotos e recomeçar?' }}
            </p>
            <div class="restart-confirm-actions">
              <button ref="restartCancelBtnRef" type="button" class="btn btn-secondary" @click="cancelRestart">
                Continuar editando
              </button>
              <button type="button" class="btn btn-discard" @click="confirmRestart">
                Descartar
              </button>
            </div>
          </div>

          <div class="preview-natureza-row" role="region" aria-label="Tipo de ocorrência selecionado">
            <div class="preview-natureza-info">
              <span class="preview-natureza-label">
                {{ isAutoCategoryMode ? 'Tipo detectado pela IA' : 'Tipo de ocorrência' }}
              </span>
              <span
                class="verification-photo-badge"
                :class="selectedNatureza === 'urbana' ? 'is-urbana' : 'is-traffic'"
              >
                <MulteiIcon :name="selectedNatureza === 'urbana' ? 'alert-triangle' : 'car'" :size="14" />
                <span>{{ selectedNatureza === 'urbana' ? 'Mobilidade urbana' : 'Infração de trânsito' }}</span>
              </span>
            </div>
            <button
              type="button"
              class="btn-switch-natureza-inline"
              :aria-label="`Alterar tipo de ocorrência para ${selectedNatureza === 'urbana' ? 'Infração de trânsito' : 'Mobilidade urbana'}`"
              @click="toggleDetectedNatureza"
            >
              <MulteiIcon name="arrows-swap" :size="14" />
              <span>Alterar tipo</span>
            </button>
          </div>

          <div class="preview-container">
            <img :src="currentPreviewPhoto" alt="Pré-visualização da foto com filtro de privacidade" class="preview-img" />
            <button
              v-if="previewPhotosList.length > 1"
              type="button"
              class="btn-switch-photo-corner"
              @click="togglePreviewPhoto"
            >
              <MulteiIcon name="image" :size="14" />
              <span>Foto {{ activePreviewPhotoIndex + 1 }}/{{ previewPhotosList.length }}</span>
              <span class="visually-hidden">: alternar entre as fotos da ocorrência</span>
              <MulteiIcon name="arrows-swap" :size="14" />
            </button>
            <button
              type="button"
              class="btn-zoom-preview"
              aria-label="Ampliar foto para conferir desfoque de privacidade"
              @click="isPreviewLightboxOpen = true"
            >
              <MulteiIcon name="zoom-in" :size="15" />
              <span>Ampliar e conferir</span>
            </button>
          </div>

          <p class="privacy-summary-pill" role="status">
            <MulteiIcon name="shield-check" :size="16" />
            <span>{{ privacyMaskSummaryText }}</span>
          </p>

          <fieldset v-if="selectedNatureza !== 'urbana'" class="verification-chip-group">
            <legend class="verification-chip-legend">
              Tipo de infração <span class="verification-chip-optional">(opcional)</span>
            </legend>
            <div class="verification-chip-list">
              <label
                v-for="opt in VERIFICATION_OPTIONS"
                :key="opt.value || 'nao-sei'"
                class="verification-chip"
                :class="{ 'is-selected': detectedVerificacao === opt.value }"
              >
                <input
                  v-model="detectedVerificacao"
                  type="radio"
                  name="incident-verification-type"
                  class="verification-chip-input"
                  :value="opt.value"
                />
                <span>{{ opt.label }}</span>
              </label>
            </div>
            <p v-if="aiSuggestedVerificacao && detectedVerificacao === aiSuggestedVerificacao" class="verification-chip-hint">
              Sugerido pela análise da IA. Altere se não estiver correto.
            </p>
          </fieldset>

          <div v-if="selectedNatureza !== 'urbana'" class="second-photo-section">
            <div v-if="!secondProcessedImageWebp" class="second-photo-add-wrap">
              <template v-if="firstPhotoVehiclePlate">
                <button
                  v-if="!showSecondPhotoPicker"
                  type="button"
                  class="btn-add-second-photo"
                  @click="openSecondPhotoPicker"
                >
                  <MulteiIcon name="plus" :size="16" />
                  <span>Adicionar 2ª foto (opcional)</span>
                </button>

                <div v-else class="second-photo-picker-inline">
                  <button type="button" class="btn btn-primary btn-second-picker" @click="triggerSecondCamera">
                    <MulteiIcon name="camera" :size="16" />
                    <span>Tirar 2ª foto</span>
                  </button>
                  <button type="button" class="btn btn-secondary btn-second-picker" @click="triggerSecondGalleryPicker">
                    <MulteiIcon name="image" :size="16" />
                    <span>Galeria</span>
                  </button>
                  <button type="button" class="btn-cancel-second-picker" @click="showSecondPhotoPicker = false">
                    Cancelar
                  </button>
                </div>
              </template>
              <p v-else class="second-photo-unavailable-note">
                2ª foto indisponível: a placa do veículo não ficou legível na 1ª foto.
              </p>
            </div>

            <div v-else class="second-photo-added-bar">
              <span class="second-photo-added-badge">
                <MulteiIcon name="check-circle" :size="16" />
                <span>2/2 fotos adicionadas</span>
              </span>
              <button type="button" class="btn-remove-second-photo" @click="removeSecondPhoto">
                Remover 2ª foto
              </button>
            </div>

            <div
              v-if="detectedIsRearView && firstPhotoVehiclePlate && !secondProcessedImageWebp"
              class="rear-view-suggestion-alert"
              role="status"
            >
              <MulteiIcon name="info" :size="17" class="rear-view-alert-icon" />
              <p class="rear-view-alert-text">
                Como a foto é da traseira, inclua a frente do veículo mostrando o painel sem credencial <strong>e a placa dianteira legível</strong>.
              </p>
            </div>

            <div v-if="secondPhotoAdBlocked" class="second-photo-error-alert" role="status">
              <MulteiIcon name="alert-triangle" :size="17" class="second-photo-error-icon" />
              <div class="second-photo-error-body">
                <p class="second-photo-error-text">
                  A 2ª foto não foi analisada porque o anúncio foi fechado antes do fim.
                </p>
                <button type="button" class="btn-reanalyze-second-photo" @click="handleRetrySecondPhotoWithAd">
                  Assistir anúncio e analisar
                </button>
              </div>
            </div>

            <div v-if="secondPhotoError" class="second-photo-error-alert" role="alert">
              <MulteiIcon name="alert-triangle" :size="17" class="second-photo-error-icon" />
              <div class="second-photo-error-body">
                <p class="second-photo-error-text">{{ secondPhotoError }}</p>
                <button
                  v-if="canReanalyzeSecondPhoto && lastSecondSelectedFile"
                  type="button"
                  class="btn-reanalyze-second-photo"
                  @click="handleReanalyzeSecondPhoto"
                >
                  <MulteiIcon name="refresh" :size="14" />
                  <span>Analisar novamente</span>
                </button>
              </div>
            </div>
          </div>

          <div
            v-if="detectedPossibleCredential && selectedNatureza !== 'urbana'"
            class="credential-review-alert"
            role="alert"
          >
            <MulteiIcon name="card" :size="19" class="credential-alert-icon" />
            <div class="credential-alert-content">
              <strong class="credential-alert-title">Aviso: a imagem será validada</strong>
              <p class="credential-alert-desc">
                Há suspeita de credencial válida no para-brisa do veículo. Ao salvar, esta ocorrência passará por revisão antes de aparecer no mapa.
              </p>
            </div>
          </div>

          <div v-if="selectedNatureza === 'urbana'" class="urban-description-box">
            <div class="urban-desc-header">
              <label for="incident-urban-desc" class="urban-desc-label">Breve descrição:</label>
              <span class="urban-desc-counter" :class="{ 'is-limit': urbanDescricao.length >= 300 }">
                {{ urbanDescricao.length }}/300
              </span>
            </div>
            <textarea
              id="incident-urban-desc"
              v-model="urbanDescricao"
              maxlength="300"
              rows="3"
              class="urban-desc-textarea"
              placeholder="Descreva o problema de acessibilidade urbana (ex.: buraco na calçada, rampa quebrada, piso tátil danificado)..."
            ></textarea>
            <p v-if="wasUrbanDescSuggestedByAi" class="urban-desc-ai-hint">
              Texto sugerido pela IA. Revise ou edite se necessário.
            </p>
          </div>

          <!-- Local da ocorrência (mantém as 3 ações: Ajustar no mapa, GPS atual e Editar endereço) -->
          <div class="location-box">
            <div class="location-header">
              <MulteiIcon name="map-pin" :size="18" class="loc-icon" />
              <div class="loc-text">
                <div class="loc-title-row">
                  <strong>Local da ocorrência</strong>
                  <span v-if="locationSource === 'exif'" class="source-badge is-exif">Da foto</span>
                  <span v-else-if="locationSource === 'device'" class="source-badge is-gps">GPS do dispositivo</span>
                  <span v-else-if="locationSource === 'manual'" class="source-badge is-manual">Ajustado no mapa</span>
                  <span v-else class="source-badge is-fallback">Posição aproximada</span>
                </div>
                <p v-if="addressText" class="loc-address" aria-live="polite">
                  {{ addressText }}
                </p>
              </div>
            </div>

            <button
              v-if="isLocationValid && !isEditingAddress && !isAdjustingLocation"
              type="button"
              class="btn-link-correct-location"
              :aria-expanded="showLocationActions ? 'true' : 'false'"
              aria-controls="incident-location-actions"
              @click="showLocationActions = !showLocationActions"
            >
              {{ showLocationActions ? 'Ocultar opções de local' : 'Corrigir local' }}
            </button>

            <div
              v-if="(isLocationValid || isEditingAddress) && (showLocationActions || isEditingAddress || isAdjustingLocation)"
              id="incident-location-actions"
              class="location-actions-bar"
            >
              <button
                type="button"
                class="btn-loc-action btn-adjust"
                :class="{ 'is-active': isAdjustingLocation }"
                @click="toggleAdjustLocation"
              >
                <MulteiIcon :name="isAdjustingLocation ? 'check' : 'map'" :size="15" />
                <span>{{ isAdjustingLocation ? 'Concluir ajuste' : 'Ajustar no mapa' }}</span>
              </button>

              <button
                type="button"
                class="btn-loc-action btn-refresh-gps"
                :disabled="isRefreshingGps"
                @click="handleRefreshGps"
              >
                <MulteiIcon :name="isRefreshingGps ? 'clock' : 'crosshair'" :size="15" />
                <span>{{ isRefreshingGps ? 'Obtendo GPS...' : 'Usar meu GPS atual' }}</span>
              </button>

              <button
                type="button"
                class="btn-loc-action btn-edit-address"
                :class="{ 'is-active': isEditingAddress }"
                @click="toggleEditAddress"
              >
                <MulteiIcon :name="isEditingAddress ? 'check' : 'edit'" :size="15" />
                <span>{{ isEditingAddress ? 'Concluir edição' : 'Editar endereço' }}</span>
              </button>
            </div>

            <div v-if="isEditingAddress" class="edit-address-panel">
              <div class="edit-address-grid">
                <div class="edit-field edit-field-street">
                  <label for="incident-street-input" class="edit-field-label">Rua / Logradouro</label>
                  <input
                    id="incident-street-input"
                    v-model="streetName"
                    type="text"
                    class="edit-field-input"
                    :class="{ 'is-invalid': !!addressEditError }"
                    :aria-invalid="addressEditError ? 'true' : undefined"
                    :aria-describedby="addressEditError ? 'manual-address-edit-error' : undefined"
                    placeholder="Ex.: Av. Paulista"
                    @input="handleManualAddressInput"
                  />
                </div>

                <div class="edit-field edit-field-number">
                  <label for="incident-number-input" class="edit-field-label">Número</label>
                  <input
                    id="incident-number-input"
                    v-model="streetNumber"
                    type="text"
                    class="edit-field-input"
                    :class="{ 'is-invalid': !!addressEditError }"
                    :aria-invalid="addressEditError ? 'true' : undefined"
                    :aria-describedby="addressEditError ? 'manual-address-edit-error' : undefined"
                    placeholder="Ex.: 1000"
                    @input="handleManualAddressInput"
                  />
                </div>

                <div class="edit-field edit-field-neighborhood">
                  <label for="incident-neighborhood-input" class="edit-field-label">Bairro</label>
                  <input
                    id="incident-neighborhood-input"
                    v-model="currentBairro"
                    type="text"
                    class="edit-field-input"
                    :class="{ 'is-invalid': !!addressEditError }"
                    :aria-invalid="addressEditError ? 'true' : undefined"
                    :aria-describedby="addressEditError ? 'manual-address-edit-error' : undefined"
                    placeholder="Ex.: Bela Vista"
                    @input="handleManualAddressInput"
                  />
                </div>
              </div>

              <p v-if="isValidatingAddress" class="edit-address-status" role="status">
                Verificando se o endereço está dentro do raio de {{ MAX_ADJUST_RADIUS_METERS }} m do GPS...
              </p>
              <div v-else-if="addressEditError" id="manual-address-edit-error" class="edit-address-error" role="alert">
                {{ addressEditError }}
              </div>

              <div class="edit-address-footer-actions">
                <button type="button" class="btn-cancel-address-edit" @click="cancelEditAddress">
                  Cancelar e restaurar
                </button>
              </div>
            </div>

            <div v-if="!isLocationValid && !isResolvingAddress && !isAdjustingLocation" class="loc-required-alert">
              <div class="loc-alert-header">
                <span class="loc-alert-badge">
                  <MulteiIcon name="alert-triangle" :size="15" />
                  <span>Endereço incompleto</span>
                </span>
                <p class="loc-alert-msg">
                  A <strong>cidade</strong> e o <strong>estado</strong> precisam ser identificados. Escolha uma das opções abaixo:
                </p>
              </div>

              <div class="loc-prominent-actions">
                <button
                  type="button"
                  class="btn-prominent btn-prominent-gps"
                  :disabled="isRefreshingGps"
                  @click="handleRefreshGps"
                >
                  <MulteiIcon name="crosshair" :size="20" class="btn-prominent-icon" />
                  <span class="btn-prominent-text">
                    <span class="btn-prominent-title">{{ isRefreshingGps ? 'Consultando GPS...' : 'Usar meu GPS atual' }}</span>
                    <span class="btn-prominent-sub">Obtém a posição exata do seu aparelho</span>
                  </span>
                </button>

                <button
                  type="button"
                  class="btn-prominent btn-prominent-map"
                  :class="{ 'is-active': isAdjustingLocation }"
                  @click="toggleAdjustLocation"
                >
                  <MulteiIcon name="map" :size="20" class="btn-prominent-icon" />
                  <span class="btn-prominent-text">
                    <span class="btn-prominent-title">{{ isAdjustingLocation ? 'Concluir escolha' : 'Ajustar no mapa' }}</span>
                    <span class="btn-prominent-sub">Arraste o pino para a rua da ocorrência</span>
                  </span>
                </button>
              </div>
            </div>

            <p v-if="gpsStatusMessage" class="gps-msg" :class="{ 'is-error': gpsStatusIsError }" role="status" aria-live="polite">
              {{ gpsStatusMessage }}
            </p>

            <div v-if="isAdjustingLocation" class="mini-map-container">
              <div class="mini-map-header-row">
                <p class="mini-map-hint">
                  Arraste o mapa para posicionar o pino no local da ocorrência (raio máximo de <strong>{{ MAX_ADJUST_RADIUS_METERS }} m</strong> do GPS).
                </p>
              </div>
              <div class="mini-map-frame">
                <MulteiMapDisplay
                  :initial-center="selectedLocation"
                  :pin-location="selectedLocation"
                  :anchor-location="gpsAnchorLocation"
                  :max-radius-meters="MAX_ADJUST_RADIUS_METERS"
                  height="280px"
                  @pin-location-change="handlePinChange"
                  @radius-limit-reached="handleRadiusLimitReached"
                  @user-location-found="handleMiniMapGpsFound"
                />
              </div>
            </div>
          </div>

          <div
            v-if="matchedEstablishment"
            class="establishment-confirm-box"
            :class="{
              'is-confirmed': establishmentConfirmChoice === 'yes',
              'is-declined': establishmentConfirmChoice === 'no'
            }"
            role="region"
            aria-labelledby="establishment-confirm-question"
          >
            <div class="establishment-confirm-head">
              <span class="establishment-confirm-ico" aria-hidden="true">
                <MulteiIcon name="building" :size="18" />
              </span>
              <div class="establishment-confirm-copy">
                <p id="establishment-confirm-question" class="establishment-confirm-question">
                  Você está em: <strong>{{ matchedEstablishment.nome }}</strong>?
                </p>
                <p class="establishment-confirm-sub">
                  Este estabelecimento é parceiro do Multei e recebe alertas de acessibilidade no dia.
                </p>
              </div>
            </div>

            <div
              class="establishment-confirm-actions"
              role="group"
              :aria-label="`Confirmar se você está em ${matchedEstablishment.nome}`"
            >
              <button
                type="button"
                class="btn-establishment-choice is-yes"
                :class="{ 'is-selected': establishmentConfirmChoice === 'yes' }"
                :aria-pressed="establishmentConfirmChoice === 'yes'"
                @click="selectEstablishmentChoice('yes')"
              >
                <MulteiIcon name="check" :size="15" />
                <span>Sim, estou aqui</span>
              </button>
              <button
                type="button"
                class="btn-establishment-choice is-no"
                :class="{ 'is-selected': establishmentConfirmChoice === 'no' }"
                :aria-pressed="establishmentConfirmChoice === 'no'"
                @click="selectEstablishmentChoice('no')"
              >
                <MulteiIcon name="x" :size="15" />
                <span>Não, estou fora</span>
              </button>
            </div>

            <div v-if="establishmentConfirmChoice === 'yes'" class="establishment-floor-wrap">
              <template v-if="matchedEstablishmentFloors.length > 0">
                <label for="incident-establishment-floor" class="establishment-floor-label">
                  Em qual piso ou setor aconteceu?
                </label>
                <select
                  id="incident-establishment-floor"
                  v-model="selectedEstablishmentFloor"
                  class="establishment-floor-select"
                >
                  <option value="">Selecione o piso (opcional)</option>
                  <option
                    v-for="floor in matchedEstablishmentFloors"
                    :key="floor"
                    :value="floor"
                  >
                    {{ floor }}
                  </option>
                </select>
                <p class="establishment-floor-hint">
                  Opcional. Facilita que a administração do local verifique e atue mais rápido.
                </p>
              </template>
              <p v-else class="establishment-confirm-note" role="status">
                <MulteiIcon name="check-circle" :size="15" />
                <span>Confirmado. Ao salvar, a administração deste local será notificada.</span>
              </p>
            </div>

            <p
              v-else-if="establishmentConfirmChoice === 'no'"
              class="establishment-confirm-note is-neutral"
              role="status"
            >
              Entendido — o registro será salvo normalmente no mapa público, sem notificar este local.
            </p>
          </div>

          <div v-if="saveError" class="alert alert-error" role="alert">
            {{ saveError }}
          </div>

          <div v-if="!showRestartConfirm" class="modal-actions preview-actions">
            <button ref="restartBtnRef" type="button" class="btn-link-restart" :disabled="isSaving" @click="requestRestart('restart')">
              Recomeçar
            </button>
            <button
              type="button"
              class="btn btn-primary btn-save-incident"
              :class="{ 'is-disabled-lock': !!addressEditError || !isLocationInBrazil }"
              :disabled="isSaving || isResolvingAddress || isValidatingAddress || !!addressEditError || !isLocationInBrazil"
              @click="handleSaveIncident"
            >
              <span v-if="isSaving">{{ savePhaseText }}</span>
              <span v-else-if="isResolvingAddress">Obtendo endereço...</span>
              <span v-else-if="isValidatingAddress">Validando endereço...</span>
              <span v-else>Salvar ocorrência</span>
            </button>
          </div>
          <div v-if="isSaving" class="saving-note-wrap" role="status" aria-live="polite">
            <p class="saving-note">{{ savePhaseText }} Aguarde um instante.</p>
            <button v-if="canForceCancelSave" type="button" class="btn-cancel-save-stall" @click="forceCancelSave">
              Cancelar envio
            </button>
          </div>
        </div>

        <div
          v-if="isPreviewLightboxOpen"
          class="preview-lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Foto ampliada para conferência de privacidade"
          @click.self="isPreviewLightboxOpen = false"
        >
          <div class="preview-lightbox-bar">
            <span class="preview-lightbox-label">Conferência de privacidade</span>
            <button
              type="button"
              class="preview-lightbox-close"
              aria-label="Fechar foto ampliada"
              data-modal-initial-focus
              @click="isPreviewLightboxOpen = false"
            >
              <MulteiIcon name="x" :size="20" />
            </button>
          </div>
          <div class="preview-lightbox-stage">
            <img :src="currentPreviewPhoto" alt="Pré-visualização ampliada com filtro de privacidade" class="preview-lightbox-img" />
          </div>
        </div>

        <div v-if="showSwitchToTrafficModal" class="switch-natureza-overlay" @click.stop>
          <div class="switch-natureza-card" role="dialog" aria-modal="true" aria-labelledby="switch-natureza-title">
            <div class="switch-natureza-icon" aria-hidden="true">
              <MulteiIcon name="car" :size="28" />
            </div>
            <h3 id="switch-natureza-title" class="switch-natureza-title">
              Identificamos um veículo na imagem. Qual tipo descreve melhor este registro?
            </h3>
            <div class="switch-natureza-actions">
              <button type="button" class="btn btn-primary" @click="confirmSwitchToTraffic">
                Mudar para infração de trânsito
              </button>
              <button type="button" class="btn btn-secondary" @click="declineSwitchToTraffic">
                Manter mobilidade urbana
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Etapa 4: Sucesso (botões acima; banner AdSense ABAIXO com rótulo "Publicidade" — F6, F47, F52) -->
      <div v-if="step === 'success'" class="step-success">
        <div class="success-icon" aria-hidden="true">
          <MulteiIcon name="check-circle" :size="38" />
        </div>
        <h3 class="success-title">Ocorrência registrada!</h3>
        <p v-if="savedForCredentialReview" class="success-desc">
          A ocorrência foi enviada para validação porque há suspeita de credencial válida na foto. Ela ficará visível no mapa após a revisão.
        </p>
        <p v-else class="success-desc">
          {{ successDescription }} Seu registro contribui com dados para apoiar a fiscalização (não gera multa oficial).
        </p>

        <MulteiResolutionAlertSignup
          v-if="!savedForCredentialReview && lastCreatedIncident?.id && lastCreatedIncident?.natureza === 'urbana'"
          :key="lastCreatedIncident.id"
          :ocorrencia-id="lastCreatedIncident.id"
          class="success-alert-signup"
        />

        <div class="success-actions-row mt-4">
          <div v-if="!savedForCredentialReview && lastCreatedIncident" class="created-share-tooltip-wrap">
            <button
              type="button"
              class="btn btn-share-created"
              :disabled="isSharingCreatedIncident"
              :aria-busy="isSharingCreatedIncident ? 'true' : undefined"
              @click="handleShareCreatedIncident"
            >
              <MulteiIcon name="share" :size="17" />
              <span>{{ isSharingCreatedIncident ? 'Gerando imagem...' : 'Compartilhar ocorrência' }}</span>
            </button>
            <span v-if="createdShareFeedback" class="created-share-tooltip" role="status" aria-live="polite">
              {{ createdShareFeedback }}
            </span>
          </div>
          <button type="button" class="btn btn-secondary btn-register-another" @click="startNewIncident">
            <MulteiIcon name="plus" :size="17" />
            <span>Registrar outra</span>
          </button>
          <button type="button" class="btn btn-primary" @click="emit('close')">
            Fechar
          </button>
        </div>

        <div
          v-if="successAdSlot"
          class="success-ad-banner-slot"
          data-manual-ad-banner
          :aria-hidden="isSuccessAdFilled ? undefined : 'true'"
        >
          <AdSenseBanner
            :ad-slot="successAdSlot"
            :width="320"
            :height="50"
            :timeout-ms="2500"
            label="Publicidade"
            @ready="handleSuccessAdReady"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import LoadingSpinner from './LoadingSpinner.vue';
import MulteiIcon from './MulteiIcon.vue';
import MulteiGpsDeniedHelp from './GpsDeniedHelp.vue';
import AdSenseBanner from '../AdSenseBanner.vue';
import {
  initializeGeminiClient,
  analyzeIncidentImage,
          analyzeSecondTrafficPhoto,
          normalizeVehiclePlate,
  compareVehicleDuplicityWithGemini
} from '../../services/geminiRemote';
import {
  extractPhotoMetadata,
  blurSensitiveContentAndCompress,
  prepareImageForGemini,
  resizeImageForServer,
  areImagesVisuallyIdentical,
  generateIncidentShareCardFile,
  encodeIncidentShareToken
} from '../../services/imageProcessor';
import {
  getReadyRewardedAd,
  prepareRewardedAdWithTimeout
} from '../../services/rewardedAdService';
import {
  shouldShowRewardedGate,
  getAdRequiredReason,
  recordCompletedAiValidation,
  recordSavedOccurrence,
  recordRewardedAdFailure,
  resetAdCounters,
  maybePreloadRewardedAd,
  resolveValidationAdUnit
} from '../../utils/multeiRewardedGate';
import {
  saveIncidentToFirebase,
  normalizeVerificacao,
  findRecentNearbyTrafficIncidents,
  fetchIncidentImageAsBase64,
  fetchActiveEstablishmentsForMatching
} from '../../services/firebaseService';
import { matchEstablishmentForIncident } from '../../utils/multeiEstablishments';
import {
  getAddressDetailsFromCoords,
  requestUserLocation,
  geocodeAddressForValidation,
  isCoordinateInBrazilBounds,
  isValidBrazilUF,
  evaluateIsBrazil,
  checkIfCoordsInBrazil
} from '../../services/geoService';
import { useModalAccessibility } from '../../composables/useModalAccessibility';


const props = defineProps({
  currentLocation: {
    type: Object,
    default: null
  },
  fallbackLocation: {
    type: Object,
    default: () => ({ latitude: -23.55052, longitude: -46.633308 })
  },
  appsScriptUrl: {
    type: String,
    default: ''
  },
  isGpsEnabled: {
    type: Boolean,
    default: true
  }
});

const emit = defineEmits(['close', 'incidentCreated', 'gpsEnabled']);

const getSafeSeedCoords = () => {
  const src = props.currentLocation || props.fallbackLocation || { latitude: -23.55052, longitude: -46.633308 };
  const lat = Number(src?.latitude);
  const lng = Number(src?.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng)
    ? { latitude: lat, longitude: lng }
    : { latitude: -23.55052, longitude: -46.633308 };
};

const hasRealPropGps = () =>
  Boolean(
    props.currentLocation &&
    Number.isFinite(Number(props.currentLocation.latitude)) &&
    Number.isFinite(Number(props.currentLocation.longitude))
  );

const seedCoords = getSafeSeedCoords();
const OUTSIDE_BRAZIL_ERROR_MSG = 'Ocorrências no Multei só podem ser incluídas no Brasil.';
const INAPPROPRIATE_PHOTO_MSG =
  'Esta imagem não pôde ser aceita pelas diretrizes do Multei. Envie uma foto nítida do veículo ou do problema na via.';
const DRAFT_STORAGE_KEY = 'multei_incident_draft_meta_v1';

const isLocationInBrazil = ref(
  isCoordinateInBrazilBounds(seedCoords.latitude, seedCoords.longitude)
);

const modalCardRef = ref(null);
const galleryInputRef = ref(null);
const secondGalleryInputRef = ref(null);
const step = ref('upload');
const isAutoCategoryMode = ref(true);
const launchedDirectCamera = ref(false);
const selectedNatureza = ref('infracao_veicular');
const urbanDescricao = ref('');
const wasUrbanDescSuggestedByAi = ref(false);
const showSwitchToTrafficModal = ref(false);
const isPreviewLightboxOpen = ref(false);
const hasActiveSubOverlay = computed(
  () => Boolean(showSwitchToTrafficModal.value || isPreviewLightboxOpen.value || showCamera.value)
);
const pendingVehicleVerification = ref('');
const pendingVehicleIsRearView = ref(false);
const pendingVehiclePossibleCredential = ref(false);
const showCamera = ref(false);
const isCapturingSecondPhoto = ref(false);
const isActivatingGpsForReport = ref(false);
const gpsActivationError = ref('');
const discardIntent = ref('restart');
const lastMaskedPlatesCount = ref(0);
const lastMaskedFacesCount = ref(0);
const pendingAdTarget = ref('first');
const pendingAdReason = ref('analyses');
const isAdLoadingOnClick = ref(false);
const savePhaseText = ref('Preparando envio...');
const canForceCancelSave = ref(false);
let saveStallTimer = null;
let saveRunId = 0;
let gpsStatusTimer = null;
let addressEditSnapshot = null;

const triggerGalleryPicker = () => {
  galleryInputRef.value?.click();
};

const openCameraForFirstPhoto = () => {
  isCapturingSecondPhoto.value = false;
  showCamera.value = true;
};

const handleOpenGalleryFromCamera = () => {
  const isSecond = isCapturingSecondPhoto.value;
  showCamera.value = false;
  isCapturingSecondPhoto.value = false;
  launchedDirectCamera.value = false;
  nextTick(() => {
    if (isSecond) {
      secondGalleryInputRef.value?.click();
    } else {
      galleryInputRef.value?.click();
    }
  });
};

const handleChooseCategoryFromCamera = () => {
  showCamera.value = false;
  isCapturingSecondPhoto.value = false;
  launchedDirectCamera.value = false;
  step.value = 'category';
};

const toggleDetectedNatureza = () => {
  isAutoCategoryMode.value = false;
  if (selectedNatureza.value === 'urbana') {
    selectedNatureza.value = 'infracao_veicular';
    if (pendingVehicleVerification.value && !detectedVerificacao.value) {
      detectedVerificacao.value = pendingVehicleVerification.value;
      aiSuggestedVerificacao.value = pendingVehicleVerification.value;
    }
    firstPhotoPossibleCredential.value = Boolean(pendingVehiclePossibleCredential.value);
    detectedPossibleCredential.value = Boolean(
      firstPhotoPossibleCredential.value || secondPhotoPossibleCredential.value
    );
    detectedIsRearView.value = Boolean(pendingVehicleIsRearView.value);
  } else {
    selectedNatureza.value = 'urbana';
    activePreviewPhotoIndex.value = 0;
    detectedPossibleCredential.value = false;
    detectedIsRearView.value = false;
  }
};

const privacyMaskSummaryText = computed(() => {
  const p = lastMaskedPlatesCount.value;
  const f = lastMaskedFacesCount.value;
  const parts = [];
  if (p > 0) parts.push(`${p} ${p === 1 ? 'placa' : 'placas'}`);
  if (f > 0) parts.push(`${f} ${f === 1 ? 'rosto' : 'rostos'}`);
  if (parts.length > 0) {
    return `${parts.join(' e ')} ocultado${p + f > 1 ? 's' : ''} automaticamente — amplie para conferir antes de salvar.`;
  }
  return 'Nenhum rosto ou placa detectado — amplie a foto para conferir antes de salvar.';
});

const activeWizardStep = computed(() => {
  if (step.value === 'success') return 3;
  if (step.value === 'preview' || step.value === 'analyzing' || step.value === 'ad-optin' || step.value === 'ad-required') {
    return 2;
  }
  return 1;
});

const modalTitleIconName = computed(() => {
  if (!props.isGpsEnabled && step.value !== 'success') return 'map-pin';
  if (step.value === 'success') return 'check-circle';
  if (step.value === 'ad-optin' || step.value === 'ad-required') return 'play-circle';
  if (step.value === 'analyzing') return 'shield-check';
  if (step.value === 'error') return 'alert-triangle';
  return 'camera';
});

const modalTitle = computed(() => {
  if (!props.isGpsEnabled && step.value !== 'success') return 'GPS necessário';
  if (step.value === 'category') return 'Tipo de ocorrência';
  if (step.value === 'upload') return 'Enviar foto';
  if (step.value === 'ad-optin') return 'Apoie o Multei';
  if (step.value === 'ad-required') return 'Anúncio não concluído';
  if (step.value === 'analyzing') return 'Analisando foto';
  if (step.value === 'error') return 'Foto não aceita';
  if (step.value === 'preview') return 'Revisar e salvar';
  if (step.value === 'success') return 'Ocorrência registrada';
  return 'Registrar ocorrência';
});

      // Permissão de localização negada pelo navegador: exibe instruções específicas (MulteiGpsDeniedHelp)
      const gpsPermissionDenied = ref(false);

      const isGeolocationPermissionDenied = async (err) => {
        // GeolocationPositionError.PERMISSION_DENIED === 1
        if (err && Number(err.code) === 1) return true;
        try {
          if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
            const status = await navigator.permissions.query({ name: 'geolocation' });
            return status?.state === 'denied';
          }
        } catch {
          // API de permissões indisponível: trata como falha genérica
        }
        return false;
      };

const handleActivateGpsForReport = async () => {
  isActivatingGpsForReport.value = true;
  gpsActivationError.value = '';
  try {
    const coords = await requestUserLocation();
    gpsPermissionDenied.value = false;
    selectedLocation.latitude = coords.latitude;
    selectedLocation.longitude = coords.longitude;
    setGpsAnchorLocation(coords.latitude, coords.longitude);
    locationSource.value = 'device';
    const inBr = await checkIfCoordsInBrazil(coords.latitude, coords.longitude);
    isLocationInBrazil.value = inBr;
    if (!inBr) {
      gpsActivationError.value = OUTSIDE_BRAZIL_ERROR_MSG;
      emit('gpsEnabled', coords);
      return;
    }
    updateAddress(coords.latitude, coords.longitude);
    emit('gpsEnabled', coords);
  } catch (err) {
    console.warn('[CreateIncidentModal] Falha ao ativar GPS:', err?.code ?? err?.name ?? 'erro');
    const denied = await isGeolocationPermissionDenied(err);
    gpsPermissionDenied.value = denied;
    gpsActivationError.value = denied
      ? ''
      : 'Não foi possível acessar o GPS. Verifique se a permissão de localização está liberada no navegador e no aparelho.';
  } finally {
    isActivatingGpsForReport.value = false;
  }
};

const handleSelectCategory = (natureza) => {
  if (!isLocationInBrazil.value) return;
  isAutoCategoryMode.value = false;
  selectedNatureza.value = natureza;
  step.value = 'upload';
};

const confirmSwitchToTraffic = () => {
  selectedNatureza.value = 'infracao_veicular';
  detectedVerificacao.value = pendingVehicleVerification.value;
  aiSuggestedVerificacao.value = pendingVehicleVerification.value;
  firstPhotoPossibleCredential.value = Boolean(pendingVehiclePossibleCredential.value);
  detectedPossibleCredential.value = Boolean(firstPhotoPossibleCredential.value);
  detectedIsRearView.value = Boolean(pendingVehicleIsRearView.value);
  urbanDescricao.value = '';
  showSwitchToTrafficModal.value = false;
};

const declineSwitchToTraffic = () => {
  selectedNatureza.value = 'urbana';
  detectedVerificacao.value = '';
  firstPhotoPossibleCredential.value = false;
  secondPhotoPossibleCredential.value = false;
  detectedPossibleCredential.value = false;
  detectedIsRearView.value = false;
  showSwitchToTrafficModal.value = false;
};
const isAnalyzing = ref(false);
const isSaving = ref(false);
      const isTimeoutError = ref(false);
      const secondPhotoAdBlocked = ref(false);
      const showLocationActions = ref(false);
      const aiSuggestedVerificacao = ref('');

      const VERIFICATION_OPTIONS = [
        { value: 'exclusiva', icon: '', label: 'Vaga exclusiva' },
        { value: 'transferencia', icon: '', label: 'Área de transferência' },
        { value: 'pedestre', icon: '', label: 'Faixa de pedestres' },
        { value: 'rampa', icon: '', label: 'Rampa obstruída' },
        { value: '', icon: '', label: 'Não sei' }
      ];

const { focusInitialElement } = useModalAccessibility({
  modalRef: modalCardRef,
  canClose: () => !isSaving.value || canForceCancelSave.value,
  onRequestClose: () => {
    if (isPreviewLightboxOpen.value) {
      isPreviewLightboxOpen.value = false;
      return 'subview';
    }
    if (showCamera.value) {
      return handleCameraCancel() === 'closed' ? 'closed' : 'subview';
    }
    if (showSwitchToTrafficModal.value) {
      declineSwitchToTraffic();
      return 'subview';
    }
    if (showRestartConfirm.value) {
      cancelRestart();
      return 'subview';
    }
    if (step.value === 'preview' && processedImageWebp.value && !isSaving.value) {
      requestRestart('close');
      return 'subview';
    }
    if (isSaving.value && canForceCancelSave.value) {
      forceCancelSave();
      return 'subview';
    }
    if (isAnalyzing.value) {
      cancelAnalysis();
    }
    emit('close');
    return 'closed';
  }
});

watch(
  [step, showCamera, showSwitchToTrafficModal, isPreviewLightboxOpen, () => props.isGpsEnabled],
  () => {
    nextTick(() => {
      focusInitialElement();
    });
  }
);

watch(
  () => props.isGpsEnabled,
  (enabled, prev) => {
    if (enabled && !prev && isLocationInBrazil.value && step.value === 'upload' && !processedImageWebp.value) {
      launchedDirectCamera.value = true;
      showCamera.value = true;
    }
  }
);

const analyzingStatusText = ref('Iniciando análise...');
const errorMessage = ref('');
const isApiError = ref(false);
const lastSelectedFile = ref(null);
const rawPreviewUrl = ref('');
const saveError = ref('');
const isAdjustingLocation = ref(false);
const isEditingAddress = ref(false);
const hasManualAddressEdit = ref(false);
const isValidatingAddress = ref(false);
const usedUnverifiedStreetNumberAdjustment = ref(false);
const addressEditError = ref('');
const addressText = ref('');
const streetName = ref('');
const streetNumber = ref('');
const gpsResolvedStreetName = ref('');
const gpsResolvedStreetNumber = ref('');
const gpsResolvedBairro = ref('');
const currentRua = ref('');
const currentBairro = ref('');
const currentCidade = ref('');
const currentEstado = ref('');
const detectedVerificacao = ref('');
const firstPhotoPossibleCredential = ref(false);
const secondPhotoPossibleCredential = ref(false);
const detectedPossibleCredential = ref(false);
    const detectedIsRearView = ref(false);
const savedForCredentialReview = ref(false);
    const firstPhotoHash = ref('');
    const firstPhotoOptimizedBase64 = ref('');
    const firstPhotoVehiclePlate = ref('');
    const secondProcessedImageWebp = ref('');
    const activePreviewPhotoIndex = ref(0);
    const showSecondPhotoPicker = ref(false);
    const secondPhotoError = ref('');
    const canReanalyzeRejectedPhoto = ref(false);
    const lastSecondSelectedFile = ref(null);
    const canReanalyzeSecondPhoto = ref(false);
const isResolvingAddress = ref(false);
let geocodeDebounceTimer = null;
let addressValidationTimer = null;
let currentAddressPromise = null;

const previewVerificationBadge = computed(() => {
  if (selectedNatureza.value === 'urbana') {
    return {
      type: 'urbana',
      icon: '🚧',
      label: 'Mobilidade urbana'
    };
  }
  const type = normalizeVerificacao(detectedVerificacao.value);
  if (type === 'exclusiva') {
    return {
      type: 'exclusiva',
      icon: '♿',
      label: 'Vaga exclusiva'
    };
  }
  if (type === 'transferencia') {
    return {
      type: 'transferencia',
      icon: '♿️↔️',
      label: 'Área de transferência'
    };
  }
  if (type === 'pedestre') {
    return {
      type: 'pedestre',
      icon: '🚷',
      label: 'Faixa de pedestres'
    };
  }
  if (type === 'rampa') {
    return {
      type: 'rampa',
      icon: '♿',
      label: 'Rampa obstruída'
    };
  }
  return null;
});

const splitStreetAndNumber = (rawRua) => {
  const clean = (rawRua || '').trim();
  if (!clean) return { streetName: '', streetNumber: '' };
  const match = clean.match(/^(.*?),\s*(\d+[A-Za-z0-9\-\/]*|s\/n|S\/N)$/i);
  if (match) {
    return {
      streetName: match[1].trim(),
      streetNumber: match[2].trim()
    };
  }
  return { streetName: clean, streetNumber: '' };
};

const composeRuaWithNumber = (sName, sNum) => {
  const cleanName = (sName || '').trim().replace(/,\s*$/, '');
  const cleanNum = (sNum || '').trim();
  if (cleanName && cleanNum) return `${cleanName}, ${cleanNum}`;
  return cleanName || cleanNum || '';
};

const syncFieldsFromRua = (rawRua, isFromGps = false) => {
  const parsed = splitStreetAndNumber(rawRua);
  streetName.value = parsed.streetName;
  streetNumber.value = parsed.streetNumber;
  if (isFromGps) {
    gpsResolvedStreetName.value = parsed.streetName;
    gpsResolvedStreetNumber.value = parsed.streetNumber;
  }
  currentRua.value = composeRuaWithNumber(streetName.value, streetNumber.value);
};

const normalizeComparison = (val) =>
  (val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(rua|r\.|r|avenida|av\.|av|alameda|al\.|travessa|tv\.|praca|pca\.)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const validateTypedAddressRadius = async () => {
  usedUnverifiedStreetNumberAdjustment.value = false;

  if (!hasManualAddressEdit.value) {
    addressEditError.value = '';
    return { valid: true };
  }

  const sName = (streetName.value || '').trim();
  const sNum = (streetNumber.value || '').trim();
  const sBairro = (currentBairro.value || '').trim();

  if (!sName) {
    const msg = 'Informe o nome da rua para validar o endereço.';
    addressEditError.value = msg;
    return { valid: false, message: msg };
  }

  const sameStreetAsGps =
    gpsResolvedStreetName.value &&
    normalizeComparison(sName) === normalizeComparison(gpsResolvedStreetName.value);
  const sameBairroAsGps =
    !sBairro ||
    !gpsResolvedBairro.value ||
    normalizeComparison(sBairro) === normalizeComparison(gpsResolvedBairro.value);
  const sameNumberAsGps =
    normalizeComparison(sNum) === normalizeComparison(gpsResolvedStreetNumber.value);

  if (sameStreetAsGps && sameBairroAsGps && sameNumberAsGps) {
    addressEditError.value = '';
    saveError.value = '';
    return { valid: true };
  }

  const outOfRadiusMessage = `O endereço digitado está a mais de ${MAX_ADJUST_RADIUS_METERS} m do local do GPS. Ajuste o pino no mapa ou informe um endereço próximo.`;
  const notFoundMessage = 'Endereço não encontrado próximo ao local. Confira o nome da rua ou ajuste o pino no mapa.';
  const networkErrorMessage = 'Não foi possível validar o endereço agora. Verifique sua conexão e tente novamente.';
  const isSemNumero = /^s\s*\/?\s*n$/i.test(sNum);
  const typedDigits = !isSemNumero && sNum ? parseInt(sNum.replace(/\D/g, ''), 10) : NaN;
  const gpsDigits = gpsResolvedStreetNumber.value
    ? parseInt(gpsResolvedStreetNumber.value.replace(/\D/g, ''), 10)
    : NaN;

  isValidatingAddress.value = true;
  try {
    const candidates = await geocodeAddressForValidation({
      streetName: sName,
      streetNumber: sNum,
      bairro: sBairro,
      cidade: currentCidade.value,
      estado: currentEstado.value,
      anchorCoords: {
        latitude: gpsAnchorLocation.latitude,
        longitude: gpsAnchorLocation.longitude
      }
    });

    const withNumberPool =
      candidates && sNum && !isSemNumero ? candidates.filter((c) => c.hasStreetNumber) : [];

    const systemCouldNotIdentifyStreetNumbers =
      !Number.isFinite(gpsDigits) && withNumberPool.length === 0;

    if (systemCouldNotIdentifyStreetNumbers && sameStreetAsGps && sameBairroAsGps) {
      if (sNum && !isSemNumero) {
        usedUnverifiedStreetNumberAdjustment.value = true;
      }
      addressEditError.value = '';
      saveError.value = '';
      return { valid: true };
    }

    if (!candidates || candidates.length === 0) {
      addressEditError.value = notFoundMessage;
      return { valid: false, message: notFoundMessage };
    }

    if (sNum && !isSemNumero && withNumberPool.length === 0) {
      const isCloseToGpsNumber =
        sameStreetAsGps &&
        Number.isFinite(typedDigits) &&
        Number.isFinite(gpsDigits) &&
        Math.abs(typedDigits - gpsDigits) <= MAX_ADJUST_RADIUS_METERS;

      if (!isCloseToGpsNumber) {
        addressEditError.value = notFoundMessage;
        return { valid: false, message: notFoundMessage };
      }
    }

    const pool = withNumberPool.length > 0 ? withNumberPool : candidates;

    let minDistance = Infinity;
    let bestCandidate = null;
    for (const cand of pool) {
      const dist = getDistanceMeters(
        gpsAnchorLocation.latitude,
        gpsAnchorLocation.longitude,
        cand.latitude,
        cand.longitude
      );
      if (dist < minDistance) {
        minDistance = dist;
        bestCandidate = cand;
      }
    }

    if (minDistance > MAX_ADJUST_RADIUS_METERS && withNumberPool.length === 0 && sameStreetAsGps && sameBairroAsGps) {
      if (
        !sNum ||
        isSemNumero ||
        (Number.isFinite(typedDigits) && Number.isFinite(gpsDigits) && Math.abs(typedDigits - gpsDigits) <= MAX_ADJUST_RADIUS_METERS)
      ) {
        addressEditError.value = '';
        saveError.value = '';
        return { valid: true };
      }
    }

    if (minDistance > MAX_ADJUST_RADIUS_METERS) {
      addressEditError.value = outOfRadiusMessage;
      return { valid: false, message: outOfRadiusMessage };
    }

    if (bestCandidate) {
      selectedLocation.latitude = bestCandidate.latitude;
      selectedLocation.longitude = bestCandidate.longitude;
    }

    addressEditError.value = '';
    saveError.value = '';
    return { valid: true };
  } catch (err) {
    console.warn('[CreateIncidentModal] Erro ao validar raio do endereço digitado:', err);
    addressEditError.value = networkErrorMessage;
    return { valid: false, message: networkErrorMessage };
  } finally {
    isValidatingAddress.value = false;
  }
};

const handleManualAddressInput = () => {
  hasManualAddressEdit.value = true;
  addressEditError.value = '';
  saveError.value = '';
  currentRua.value = composeRuaWithNumber(streetName.value, streetNumber.value);
  const cityState = [currentCidade.value, currentEstado.value].filter(Boolean).join(' - ');
  const parts = [currentRua.value, (currentBairro.value || '').trim(), cityState].filter(Boolean);
  if (parts.length > 0) {
    addressText.value = parts.join(' - ');
  }

  if (addressValidationTimer) clearTimeout(addressValidationTimer);
  addressValidationTimer = setTimeout(() => {
    validateTypedAddressRadius();
  }, 650);
};

const cancelEditAddress = () => {
  if (addressValidationTimer) {
    clearTimeout(addressValidationTimer);
    addressValidationTimer = null;
  }
  if (addressEditSnapshot) {
    streetName.value = addressEditSnapshot.streetName;
    streetNumber.value = addressEditSnapshot.streetNumber;
    currentRua.value = addressEditSnapshot.currentRua;
    currentBairro.value = addressEditSnapshot.currentBairro;
    addressText.value = addressEditSnapshot.addressText;
    hasManualAddressEdit.value = addressEditSnapshot.hasManualAddressEdit;
  } else {
    streetName.value = gpsResolvedStreetName.value;
    streetNumber.value = gpsResolvedStreetNumber.value;
    currentBairro.value = gpsResolvedBairro.value;
    currentRua.value = composeRuaWithNumber(streetName.value, streetNumber.value);
    hasManualAddressEdit.value = false;
  }
  addressEditError.value = '';
  isValidatingAddress.value = false;
  isEditingAddress.value = false;
};

const toggleEditAddress = async () => {
  if (!isEditingAddress.value) {
    if (currentRua.value && !streetName.value) {
      syncFieldsFromRua(currentRua.value);
    }
    addressEditSnapshot = {
      streetName: streetName.value,
      streetNumber: streetNumber.value,
      currentRua: currentRua.value,
      currentBairro: currentBairro.value,
      addressText: addressText.value,
      hasManualAddressEdit: hasManualAddressEdit.value
    };
    isAdjustingLocation.value = false;
    isEditingAddress.value = true;
    return;
  }

  if (hasManualAddressEdit.value) {
    if (addressValidationTimer) {
      clearTimeout(addressValidationTimer);
      addressValidationTimer = null;
    }
    const validation = await validateTypedAddressRadius();
    if (!validation.valid) {
      return;
    }
  }

  isEditingAddress.value = false;
};

// Origem da foto ('camera' | 'gallery') e metadados EXIF extraídos para classificação de qualidade (A, B, C)
const photoOrigin = ref('gallery');
const photoExifLocation = ref(null);
const photoExifDate = ref(null);
const CLASSIFICATION_MAX_RADIUS_METERS = 300;
const CLASSIFICATION_MAX_AGE_MS = 60 * 60 * 1000; // 1 hora

const getDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const computeIncidentClassification = () => {
  // Se houve ajuste manual de número em uma rua onde o sistema não conseguiu identificar a numeração,
  // classifica a denúncia como "B" por conta desse ajuste
  if (usedUnverifiedStreetNumberAdjustment.value) {
    return 'B';
  }

  // 1. Fotos tiradas diretamente pela câmera integrada do App ("Tirar Foto Agora") são classificadas como "A"
  if (photoOrigin.value === 'camera') {
    return 'A';
  }

  // 2. Fotos adicionadas da galeria: validar metadados EXIF (última 1h + raio de 300m de selectedLocation)
  let isWithinLastHour = false;
  if (photoExifDate.value instanceof Date && !isNaN(photoExifDate.value.getTime())) {
    const diffMs = Date.now() - photoExifDate.value.getTime();
    // Tolerância de 5 min para pequenos desvios de relógio do aparelho e limite máximo de 1 hora
    if (diffMs >= -5 * 60 * 1000 && diffMs <= CLASSIFICATION_MAX_AGE_MS) {
      isWithinLastHour = true;
    }
  }

  let isWithin300m = false;
  if (
    photoExifLocation.value &&
    Number.isFinite(photoExifLocation.value.latitude) &&
    Number.isFinite(photoExifLocation.value.longitude) &&
    Number.isFinite(selectedLocation.latitude) &&
    Number.isFinite(selectedLocation.longitude)
  ) {
    const distMeters = getDistanceMeters(
      photoExifLocation.value.latitude,
      photoExifLocation.value.longitude,
      selectedLocation.latitude,
      selectedLocation.longitude
    );
    if (distMeters <= CLASSIFICATION_MAX_RADIUS_METERS) {
      isWithin300m = true;
    }
  }

  if (isWithinLastHour && isWithin300m) {
    return 'A';
  }
  if (isWithinLastHour || isWithin300m) {
    return 'B';
  }
  return 'C';
};

const locationSource = ref('fallback');
const isRefreshingGps = ref(false);
const gpsStatusMessage = ref('');
const gpsStatusIsError = ref(false);

const MAX_ADJUST_RADIUS_METERS = 200;
const processedImageWebp = ref('');
const selectedLocation = reactive({
  latitude: seedCoords.latitude,
  longitude: seedCoords.longitude
});
const gpsAnchorLocation = reactive({
  latitude: seedCoords.latitude,
  longitude: seedCoords.longitude
});

const setGpsAnchorLocation = (lat, lng) => {
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    gpsAnchorLocation.latitude = lat;
    gpsAnchorLocation.longitude = lng;
  }
};

const clampCoordsToAnchor = (targetLat, targetLng) => {
  const anchorLat = gpsAnchorLocation.latitude;
  const anchorLng = gpsAnchorLocation.longitude;
  if (!Number.isFinite(anchorLat) || !Number.isFinite(anchorLng)) {
    return { latitude: targetLat, longitude: targetLng, clamped: false };
  }

  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(targetLat - anchorLat);
  const dLng = toRad(targetLng - anchorLng);
  const lat1 = toRad(anchorLat);
  const lat2 = toRad(targetLat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  if (distance <= MAX_ADJUST_RADIUS_METERS || distance === 0) {
    return { latitude: targetLat, longitude: targetLng, clamped: false };
  }

  const ratio = MAX_ADJUST_RADIUS_METERS / distance;
  return {
    latitude: Number((anchorLat + (targetLat - anchorLat) * ratio).toFixed(6)),
    longitude: Number((anchorLng + (targetLng - anchorLng) * ratio).toFixed(6)),
    clamped: true
  };
};

// --- Trava de Segurança 1: Cidade e Estado Obrigatórios para Salvar ---
const isLocationValid = computed(() => {
  return Boolean(
    locationSource.value !== 'fallback' &&
    currentCidade.value && 
    currentCidade.value.trim().length > 0 &&
    currentEstado.value && 
    currentEstado.value.trim().length > 0
  );
});

const activePartnerEstablishments = ref([]);
const establishmentConfirmChoice = ref(null);
const selectedEstablishmentFloor = ref('');

const matchedEstablishmentMatch = computed(() => {
  if (!isLocationInBrazil.value || locationSource.value === 'fallback') return null;
  if (!Array.isArray(activePartnerEstablishments.value) || activePartnerEstablishments.value.length === 0) {
    return null;
  }
  const lat = Number(selectedLocation.latitude);
  const lng = Number(selectedLocation.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const effectiveRua = composeRuaWithNumber(streetName.value, streetNumber.value) || currentRua.value;
  return matchEstablishmentForIncident(
    {
      latitude: lat,
      longitude: lng,
      rua: effectiveRua,
      cidade: currentCidade.value,
      estado: currentEstado.value
    },
    activePartnerEstablishments.value
  );
});

const matchedEstablishment = computed(() => matchedEstablishmentMatch.value?.establishment || null);

const matchedEstablishmentFloors = computed(() =>
  Array.isArray(matchedEstablishment.value?.pisos) ? matchedEstablishment.value.pisos : []
);

const selectEstablishmentChoice = (choice) => {
  establishmentConfirmChoice.value = choice;
  if (choice !== 'yes') {
    selectedEstablishmentFloor.value = '';
  }
};

watch(
  () => matchedEstablishment.value?.id || '',
  (nextId, prevId) => {
    if (nextId !== prevId) {
      establishmentConfirmChoice.value = null;
      selectedEstablishmentFloor.value = '';
    }
  }
);

  // --- Trava de Segurança 2: Cache de Análise Gemini (até 2x por foto/dia via SHA-256, exceto foto gerada por IA ou inapropriada) ---
  const GEMINI_CACHE_PREFIX = 'multei_gemini_cache_v13_';
const GEMINI_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
    const MAX_GEMINI_ANALYSIS_ATTEMPTS = 2;
    const sessionPlateMemoryCache = new Map();

    const isAiGeneratedPhotoRejection = (analysis) => {
      if (!analysis) return false;
      return Boolean(analysis.isAiGenerated);
    };

    const isInappropriatePhotoRejection = (analysis) => {
      if (!analysis) return false;
      if (analysis.isAppropriate === false) return true;
      const reason = String(analysis.rejectionReason || '').trim().toLowerCase();
      return (
        reason === 'foto inapropriada' ||
        reason.includes('foto inapropriada') ||
        reason.includes('conteúdo impróprio') ||
        reason.includes('conteudo improprio')
      );
    };

    const isFirstPhotoAnalysisRejected = (analysis, natureza) => {
      if (!analysis || analysis.apiError) return false;
      if (isAiGeneratedPhotoRejection(analysis)) return true;
      if (isInappropriatePhotoRejection(analysis)) return true;
      if (natureza === 'urbana') {
        return analysis.isUrbanEnvironment === false;
      }
      const normalizedVerif = normalizeVerificacao(analysis.verification);
      return !analysis.hasVehicle && normalizedVerif !== 'transferencia' && normalizedVerif !== 'rampa';
    };

    const isSecondPhotoAnalysisRejected = (secondAnalysis, expectedPlate) => {
      if (!secondAnalysis || secondAnalysis.apiError) return false;
      if (isAiGeneratedPhotoRejection(secondAnalysis)) return true;
      if (isInappropriatePhotoRejection(secondAnalysis)) return true;
      if (secondAnalysis.hasReadablePlate === false) return true;
      const plate = normalizeVehiclePlate(secondAnalysis.vehiclePlate);
      if (!plate) return true;
      if (expectedPlate && plate !== expectedPlate) return true;
      return false;
    };

const computeFileSha256 = async (file) => {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (err) {
    console.warn('[CreateIncidentModal] Erro ao calcular SHA-256 via WebCrypto:', err);
  }
  return `${file.name}_${file.size}_${file.lastModified}`;
};

  const getCachedGeminiAnalysisEntry = (hash) => {
  if (typeof window === 'undefined' || !hash) return null;
  try {
    const raw = localStorage.getItem(`${GEMINI_CACHE_PREFIX}${hash}`);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (
      Date.now() - cached.timestamp > GEMINI_CACHE_TTL_MS ||
      !cached.data ||
      (!('verification' in cached.data) && !('isAppropriate' in cached.data))
    ) {
      localStorage.removeItem(`${GEMINI_CACHE_PREFIX}${hash}`);
      sessionPlateMemoryCache.delete(hash);
      return null;
    }
    const restored = { ...cached.data };
    if (sessionPlateMemoryCache.has(hash)) {
      restored.vehiclePlate = sessionPlateMemoryCache.get(hash);
    }
    const attempts = Math.max(1, Number(cached.attempts || 1));
    return { data: restored, attempts };
  } catch (e) {
    console.warn('[CreateIncidentModal] Erro ao ler cache Gemini:', e);
    return null;
  }
};

  const getCachedAiGeneratedRejection = (rawHash) => {
    if (!rawHash) return null;
    const suffixes = ['infracao_veicular', 'urbana', 'second_traffic'];
    for (const suffix of suffixes) {
      const entry = getCachedGeminiAnalysisEntry(`${rawHash}_${suffix}`);
      if (entry?.data && isAiGeneratedPhotoRejection(entry.data)) {
        return entry.data;
      }
    }
    return null;
  };

  const saveGeminiAnalysisCache = (hash, data, attempts = 1) => {
  if (typeof window === 'undefined' || !hash || !data) return;
  try {
    if (typeof data.vehiclePlate === 'string') {
      sessionPlateMemoryCache.set(hash, data.vehiclePlate);
    }
    const safeForStorage = {
      ...data,
      hasReadablePlate: Boolean(normalizeVehiclePlate(data.vehiclePlate))
    };
    delete safeForStorage.vehiclePlate;
    localStorage.setItem(`${GEMINI_CACHE_PREFIX}${hash}`, JSON.stringify({
      timestamp: Date.now(),
      attempts: Math.max(1, Number(attempts || 1)),
      data: safeForStorage
    }));
  } catch (e) {
    console.warn('[CreateIncidentModal] Erro ao salvar cache Gemini:', e);
  }
};

const UF_MAP = {
  'acre': 'AC', 'alagoas': 'AL', 'amapá': 'AP', 'amapa': 'AP',
  'amazonas': 'AM', 'bahia': 'BA', 'ceará': 'CE', 'ceara': 'CE',
  'distrito federal': 'DF', 'espírito santo': 'ES', 'espirito santo': 'ES',
  'goiás': 'GO', 'goias': 'GO', 'maranhão': 'MA', 'maranhao': 'MA',
  'mato grosso': 'MT', 'mato grosso do sul': 'MS', 'minas gerais': 'MG',
  'pará': 'PA', 'para': 'PA', 'paraíba': 'PB', 'paraiba': 'PB',
  'paraná': 'PR', 'parana': 'PR', 'pernambuco': 'PE', 'piauí': 'PI',
  'piaui': 'PI', 'rio de janeiro': 'RJ', 'rio grande do norte': 'RN',
  'rio grande do sul': 'RS', 'rondônia': 'RO', 'rondonia': 'RO',
  'roraima': 'RR', 'santa catarina': 'SC', 'são paulo': 'SP',
  'sao paulo': 'SP', 'sergipe': 'SE', 'tocantins': 'TO'
};

const CITY_TO_UF = {
  'belo horizonte': 'MG', 'contagem': 'MG', 'betim': 'MG', 'uberlândia': 'MG', 'juiz de fora': 'MG',
  'são paulo': 'SP', 'campinas': 'SP', 'guarulhos': 'SP', 'santos': 'SP', 'são bernardo do campo': 'SP',
  'rio de janeiro': 'RJ', 'niterói': 'RJ', 'duque de caxias': 'RJ', 'são gonçalo': 'RJ',
  'brasília': 'DF', 'curitiba': 'PR', 'londrina': 'PR', 'maringá': 'PR',
  'porto alegre': 'RS', 'caxias do sul': 'RS', 'salvador': 'BA', 'feira de santana': 'BA',
  'fortaleza': 'CE', 'recife': 'PE', 'olinda': 'PE', 'goiânia': 'GO', 'manaus': 'AM',
  'belém': 'PA', 'florianópolis': 'SC', 'joinville': 'SC', 'vitória': 'ES', 'vila velha': 'ES',
  'natal': 'RN', 'joão pessoa': 'PB', 'maceió': 'AL', 'teresina': 'PI', 'aracaju': 'SE',
  'campo grande': 'MS', 'cuiabá': 'MT', 'porto velho': 'RO', 'macapá': 'AP', 'palmas': 'TO',
  'boa vista': 'RR', 'rio branco': 'AC'
};

const extractCityAndStateFromText = (text) => {
  if (!text || typeof text !== 'string') return { cidade: '', estado: '' };
  const clean = text.trim();
  if (clean.startsWith('Lat:') || clean.startsWith('Buscando')) return { cidade: '', estado: '' };

  let cidade = '';
  let estado = '';

  const allUFs = new Set(Object.values(UF_MAP));

  // 1. Procura ' - UF' ou ', UF' onde UF é uma das 27 siglas válidas do Brasil
  // Ex: 'Belo Horizonte - MG', 'São Paulo - SP', 'Floramar, Belo Horizonte - MG, 31742-190'
  const ufPattern = /[\s,-]+([A-Z]{2})(?:[\s,–-]|$)/g;
  let match;
  while ((match = ufPattern.exec(clean)) !== null) {
    const candidate = match[1].toUpperCase();
    if (allUFs.has(candidate)) {
      estado = candidate;
      const beforeUf = clean.substring(0, match.index).trim();
      const beforeParts = beforeUf.split(/[,–-]/).map(s => s.trim()).filter(Boolean);
      if (beforeParts.length > 0) {
        cidade = beforeParts[beforeParts.length - 1];
      }
      break;
    }
  }

  // 2. Se não achou estado em sigla, procura por extenso
  if (!estado) {
    const lower = clean.toLowerCase();
    for (const [name, uf] of Object.entries(UF_MAP)) {
      if (lower.includes(name)) {
        estado = uf;
        break;
      }
    }
  }

  // 3. Se ainda não tem cidade, pega o penúltimo ou último termo antes do CEP/país
  if (!cidade) {
    let s = clean.replace(/,\s*Brasil\s*$/i, '').replace(/,?\s*\d{5}-?\d{3}.*$/, '').trim();
    const parts = s.split(/[,–-]/).map(p => p.trim()).filter(Boolean);
    const nonStateParts = parts.filter(p => !allUFs.has(p.toUpperCase()) && !/^\d+$/.test(p));
    if (nonStateParts.length > 0) {
      cidade = nonStateParts[nonStateParts.length - 1];
    }
  }

  // Se a cidade capturada for na verdade o nome de um estado por extenso (ex: 'Belo Horizonte - Minas Gerais')
  if (cidade && UF_MAP[cidade.toLowerCase()]) {
    const lower = clean.toLowerCase();
    for (const city of Object.keys(CITY_TO_UF)) {
      if (lower.includes(city)) {
        cidade = city.replace(/(^\w|\s\w)/g, m => m.toUpperCase());
        break;
      }
    }
  }

  // Limpeza de cidade
  if (cidade) {
    cidade = cidade.replace(/\d{5}-?\d{3}/g, '').replace(/,\s*$/, '').trim();
  }

  if (cidade && !estado) {
    const cityLower = cidade.toLowerCase();
    if (CITY_TO_UF[cityLower]) {
      estado = CITY_TO_UF[cityLower];
    }
  }

  let rua = '';
  let bairro = '';
  const dashSegments = clean
    .replace(/,\s*Brasil\s*$/i, '')
    .replace(/,?\s*\d{5}-?\d{3}.*$/, '')
    .split(/\s+[–-]\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  if (dashSegments.length >= 3) {
    rua = dashSegments[0];
    bairro = dashSegments[1];
  } else if (dashSegments.length === 2 && dashSegments[0].toLowerCase() !== cidade.toLowerCase()) {
    const subParts = dashSegments[0].split(',').map(s => s.trim()).filter(Boolean);
    if (subParts.length >= 2 && !/^\d+[A-Za-z]?$/.test(subParts[subParts.length - 1])) {
      rua = subParts.slice(0, -1).join(', ');
      bairro = subParts[subParts.length - 1];
    } else {
      rua = dashSegments[0];
    }
  }

  return { rua, bairro, cidade, estado };
};

const config = useRuntimeConfig();
// Análise por IA feita no servidor (/api/multei/ia): a chave do Gemini não fica no navegador
const geminiClient = initializeGeminiClient();
const successAdSlot = computed(() =>
  String(config.public.adsenseSuccessSlot || '5711602967').trim()
);

      // Status do banner da tela de sucesso: o espaço é sempre reservado; quando não preenchido,
      // o espaço fica neutro e oculto para tecnologias assistivas (aria-hidden).
      const successAdStatus = ref('');
      const isSuccessAdFilled = computed(() =>
        successAdStatus.value === 'filled' || successAdStatus.value === 'dev-preview'
      );
      const handleSuccessAdReady = (payload) => {
        successAdStatus.value = String(payload?.status || '');
      };

      // --- Regra centralizada de Anúncio Premiado (2 ocorrências salvas OU 4ª análise concluída — F4, F5) ---
      const validationAdUnit = computed(() => resolveValidationAdUnit(config.public));
      const isPreparingValidationAd = ref(false);

      // Tempo máximo de verificação silenciosa antes de exibir o aviso de anúncio premiado
      const AD_PRECHECK_TIMEOUT_MS = 3500;

      const enterRewardedOptIn = (target) => {
        invalidateAnalysisRun();
        isAnalyzing.value = false;
        isPreparingValidationAd.value = false;
        isAdLoadingOnClick.value = false;
        pendingAdTarget.value = target;
        pendingAdReason.value = getAdRequiredReason() || 'analyses';
        if (target === 'second') {
          restoreAfterSecondPhotoRun();
        }
        step.value = 'ad-optin';
      };

      // Só exibe o cartão "Apoie o Multei" quando o anúncio premiado realmente está pronto (`rewardedSlotReady`).
      // Se não houver inventário/adblock/timeout, registra a falha silenciosamente e libera a análise direto.
      const checkAndPromptRewardedAd = async (target, isStaleFn) => {
        const unit = validationAdUnit.value;
        if (!unit) {
          recordRewardedAdFailure();
          return false;
        }
        if (getReadyRewardedAd(unit)) {
          enterRewardedOptIn(target);
          return true;
        }
        const prepared = await prepareRewardedAdWithTimeout(unit, AD_PRECHECK_TIMEOUT_MS);
        if (isStaleFn()) return true;
        if (prepared?.status === 'ready' && typeof prepared.show === 'function') {
          enterRewardedOptIn(target);
          return true;
        }
        recordRewardedAdFailure();
        return false;
      };

      const resumePendingAfterAd = async () => {
        const target = pendingAdTarget.value;
        if (target === 'second') {
          if (lastSecondSelectedFile.value) {
            await processSecondSelectedImage(lastSecondSelectedFile.value, { skipAdGate: true });
          } else {
            step.value = 'preview';
          }
          return;
        }
        if (lastSelectedFile.value) {
          if (!rawPreviewUrl.value) {
            rawPreviewUrl.value = URL.createObjectURL(lastSelectedFile.value);
          }
          await processSelectedImage(lastSelectedFile.value, { skipAdGate: true });
        } else {
          resetToUpload();
        }
      };

      const handleConfirmWatchRewardedAd = async () => {
        if (isAdLoadingOnClick.value) return;
        const unit = validationAdUnit.value;
        const readyNow = getReadyRewardedAd(unit);
        let outcome = null;

        if (readyNow && typeof readyNow.show === 'function') {
          try {
            outcome = await readyNow.show();
          } catch {
            outcome = { granted: false, failed: true };
          }
        } else {
          isAdLoadingOnClick.value = true;
          let prepared = null;
          try {
            prepared = await prepareRewardedAdWithTimeout(unit, 8000);
          } catch {
            prepared = null;
          } finally {
            isAdLoadingOnClick.value = false;
          }

          if (!prepared || prepared.status !== 'ready' || typeof prepared.show !== 'function') {
            recordRewardedAdFailure();
            await resumePendingAfterAd();
            return;
          }

          try {
            outcome = await prepared.show();
          } catch {
            outcome = { granted: false, failed: true };
          }
        }

        if (outcome?.granted) {
          resetAdCounters();
          await resumePendingAfterAd();
          return;
        }

        if (outcome?.failed) {
          recordRewardedAdFailure();
          await resumePendingAfterAd();
          return;
        }

        maybePreloadRewardedAd(unit);
        if (pendingAdTarget.value === 'second') {
          secondPhotoAdBlocked.value = true;
          step.value = 'preview';
        } else {
          step.value = 'ad-required';
        }
      };

      const handleCancelAdOptIn = () => {
        if (pendingAdTarget.value === 'second') {
          step.value = 'preview';
          return;
        }
        resetToUpload();
      };

      // --- Cancelamento e limite de tempo da análise por IA ---
      // O serviço de IA não aceita AbortSignal; usamos um identificador de execução para descartar
      // resultados que cheguem após cancelamento/timeout.
      const ANALYSIS_TIMEOUT_MS = 45000;
      let analysisRunId = 0;
      let analysisTimeoutTimer = null;
      let secondPhotoRunRestore = null;
      const analyzingTarget = ref('first');

      const clearAnalysisTimeout = () => {
        if (analysisTimeoutTimer) {
          clearTimeout(analysisTimeoutTimer);
          analysisTimeoutTimer = null;
        }
      };

      const startAnalysisTimeout = (runId) => {
        clearAnalysisTimeout();
        analysisTimeoutTimer = setTimeout(() => {
          analysisTimeoutTimer = null;
          if (runId !== analysisRunId) return;
          handleAnalysisTimeout();
        }, ANALYSIS_TIMEOUT_MS);
      };

      const beginAnalysisRun = (target) => {
        analysisRunId += 1;
        analyzingTarget.value = target;
        isPreparingValidationAd.value = false;
        startAnalysisTimeout(analysisRunId);
        return analysisRunId;
      };

      const invalidateAnalysisRun = () => {
        analysisRunId += 1;
        clearAnalysisTimeout();
        isAnalyzing.value = false;
        isPreparingValidationAd.value = false;
      };

      const restoreAfterSecondPhotoRun = () => {
        if (!secondPhotoRunRestore) return;
        const { previousRawPreviewUrl } = secondPhotoRunRestore;
        secondPhotoRunRestore = null;
        if (rawPreviewUrl.value && rawPreviewUrl.value !== previousRawPreviewUrl) {
          URL.revokeObjectURL(rawPreviewUrl.value);
        }
        rawPreviewUrl.value = previousRawPreviewUrl;
      };

      const handleAnalysisTimeout = () => {
        const target = analyzingTarget.value;
        invalidateAnalysisRun();
        if (target === 'second') {
          restoreAfterSecondPhotoRun();
          canReanalyzeSecondPhoto.value = true;
          secondPhotoError.value =
            'A análise da 2ª foto demorou mais que o esperado. Tente novamente ou escolha outra foto.';
          step.value = 'preview';
          return;
        }
        isApiError.value = true;
        isTimeoutError.value = true;
        canReanalyzeRejectedPhoto.value = false;
        errorMessage.value =
          'A análise demorou mais que o esperado. Verifique sua conexão e tente novamente ou escolha outra foto.';
        step.value = 'error';
      };

      const cancelAnalysis = () => {
        if (!isAnalyzing.value) return;
        const target = analyzingTarget.value;
        invalidateAnalysisRun();
        if (target === 'second') {
          restoreAfterSecondPhotoRun();
          step.value = 'preview';
          return;
        }
        // Descarta a busca de endereço pendente da foto cancelada
        latestAddressRequestId += 1;
        isResolvingAddress.value = false;
        resetToUpload();
      };

      const handleHeaderClose = () => {
        if (isSaving.value && !canForceCancelSave.value) return;
        if (isSaving.value && canForceCancelSave.value) {
          forceCancelSave();
          return;
        }
        if (step.value === 'preview' && processedImageWebp.value) {
          requestRestart('close');
          return;
        }
        if (isAnalyzing.value) {
          cancelAnalysis();
        }
        emit('close');
      };

      const clearDraftMeta = () => {
        if (typeof window === 'undefined') return;
        try {
          window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        } catch {}
      };

      const saveDraftMeta = () => {
        if (typeof window === 'undefined' || step.value !== 'preview') return;
        try {
          window.sessionStorage.setItem(
            DRAFT_STORAGE_KEY,
            JSON.stringify({
              natureza: selectedNatureza.value,
              verificacao: detectedVerificacao.value,
              urbanDescricao: urbanDescricao.value,
              streetName: streetName.value,
              streetNumber: streetNumber.value,
              currentBairro: currentBairro.value
            })
          );
        } catch {}
      };

      watch([selectedNatureza, detectedVerificacao, urbanDescricao, streetName, streetNumber, currentBairro], () => {
        saveDraftMeta();
      });

      const withTimeout = (promise, ms, label) => {
        let timer = null;
        return Promise.race([
          promise,
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`TIMEOUT:${label}`)), ms);
          })
        ]).finally(() => {
          if (timer) clearTimeout(timer);
        });
      };

      const forceCancelSave = () => {
        saveRunId += 1;
        if (saveStallTimer) {
          clearTimeout(saveStallTimer);
          saveStallTimer = null;
        }
        isSaving.value = false;
        canForceCancelSave.value = false;
        saveError.value = 'Envio cancelado porque a conexão demorou demais. Seus dados continuam aqui para tentar novamente.';
      };

let latestAddressRequestId = 0;
const lastGeocodedCoords = reactive({
  latitude: null,
  longitude: null
});

const updateAddress = async (lat, lng) => {
  const requestId = ++latestAddressRequestId;
  lastGeocodedCoords.latitude = lat;
  lastGeocodedCoords.longitude = lng;
  isResolvingAddress.value = true;
  if (!isCoordinateInBrazilBounds(lat, lng)) {
    isLocationInBrazil.value = false;
    saveError.value = OUTSIDE_BRAZIL_ERROR_MSG;
  }
  if (!addressText.value) {
    addressText.value = 'Buscando endereço...';
  }
  try {
    const details = await getAddressDetailsFromCoords(lat, lng);
    if (requestId !== latestAddressRequestId) {
      return details;
    }

    const fromText = details.formattedAddress
      ? extractCityAndStateFromText(details.formattedAddress)
      : { rua: '', bairro: '', cidade: '', estado: '' };

    const parsedDetailsRua = splitStreetAndNumber(details.rua || '');
    const parsedTextRua = splitStreetAndNumber(fromText.rua || '');
    const bestStreetName = parsedDetailsRua.streetName || parsedTextRua.streetName;
    const bestStreetNumber = parsedDetailsRua.streetNumber || parsedTextRua.streetNumber;
    const resolvedRua = composeRuaWithNumber(bestStreetName, bestStreetNumber);

    const resolvedBairro = (details.bairro || fromText.bairro || '').trim();
    const resolvedCidade = (details.cidade || fromText.cidade || '').trim();
    const resolvedEstado = (details.estado || fromText.estado || '').trim();

    const inBrazilResolved = evaluateIsBrazil({
      latitude: lat,
      longitude: lng,
      countryCode: details.countryCode,
      pais: details.pais,
      estado: resolvedEstado || details.estado,
      isBrazil: details.isBrazil
    });
    isLocationInBrazil.value = inBrazilResolved;
    if (!inBrazilResolved) {
      saveError.value = OUTSIDE_BRAZIL_ERROR_MSG;
    } else if (saveError.value === OUTSIDE_BRAZIL_ERROR_MSG) {
      saveError.value = '';
    }

    if (!hasManualAddressEdit.value) {
      syncFieldsFromRua(resolvedRua, true);
      currentBairro.value = resolvedBairro;
      gpsResolvedBairro.value = resolvedBairro;
    } else {
      if (resolvedRua && !currentRua.value) {
        syncFieldsFromRua(resolvedRua, false);
      } else if (bestStreetNumber && !streetNumber.value) {
        streetNumber.value = bestStreetNumber;
        currentRua.value = composeRuaWithNumber(streetName.value, streetNumber.value);
      }
      if (resolvedBairro && !currentBairro.value) {
        currentBairro.value = resolvedBairro;
      }
    }

    if (resolvedCidade) currentCidade.value = resolvedCidade;
    if (resolvedEstado) currentEstado.value = resolvedEstado;

    const composedDisplay = [
      currentRua.value,
      currentBairro.value,
      [currentCidade.value, currentEstado.value].filter(Boolean).join(' - ')
    ].filter(Boolean).join(' - ');

    if (composedDisplay && currentRua.value) {
      addressText.value = composedDisplay;
    } else if (details.formattedAddress && !details.formattedAddress.startsWith('Lat:')) {
      addressText.value = details.formattedAddress;
    } else if (composedDisplay) {
      addressText.value = composedDisplay;
    } else {
      addressText.value = details.formattedAddress || `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`;
    }

    return details;
  } catch {
    if (requestId === latestAddressRequestId && (!addressText.value || addressText.value.startsWith('Buscando'))) {
      addressText.value = `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`;
    }
    return null;
  } finally {
    if (requestId === latestAddressRequestId) {
      isResolvingAddress.value = false;
    }
  }
};

watch(addressText, (newText) => {
  if (newText && (!currentCidade.value || !currentEstado.value || !currentRua.value || !currentBairro.value)) {
    const fromText = extractCityAndStateFromText(newText);
    if (fromText.rua && !currentRua.value) {
      syncFieldsFromRua(fromText.rua, !hasManualAddressEdit.value);
    }
    if (fromText.bairro && !currentBairro.value) {
      currentBairro.value = fromText.bairro;
      if (!hasManualAddressEdit.value) {
        gpsResolvedBairro.value = fromText.bairro;
      }
    }
    if (fromText.cidade && !currentCidade.value) currentCidade.value = fromText.cidade;
    if (fromText.estado && !currentEstado.value) currentEstado.value = fromText.estado;
  }
});

const handleRefreshGps = async () => {
  isRefreshingGps.value = true;
  gpsStatusMessage.value = 'Consultando o GPS do dispositivo...';
  gpsStatusIsError.value = false;
  addressEditError.value = '';
  saveError.value = '';

  try {
    const coords = await requestUserLocation();
    selectedLocation.latitude = coords.latitude;
    selectedLocation.longitude = coords.longitude;
    setGpsAnchorLocation(coords.latitude, coords.longitude);
    locationSource.value = 'device';
    hasManualAddressEdit.value = false;
    usedUnverifiedStreetNumberAdjustment.value = false;
    gpsStatusMessage.value = 'Localização atualizada com sucesso!';
    await updateAddress(coords.latitude, coords.longitude);
  } catch (err) {
    console.error('Erro ao atualizar GPS:', err);
    gpsStatusIsError.value = true;
    gpsStatusMessage.value = 'Não foi possível obter o GPS. Verifique se a localização está autorizada no navegador.';
  } finally {
    isRefreshingGps.value = false;
    if (gpsStatusTimer) clearTimeout(gpsStatusTimer);
    gpsStatusTimer = setTimeout(() => {
      if (!gpsStatusIsError.value) {
        gpsStatusMessage.value = '';
      }
    }, 4000);
  }
};

onMounted(async () => {
  maybePreloadRewardedAd(validationAdUnit.value);
  void fetchActiveEstablishmentsForMatching()
    .then((list) => {
      activePartnerEstablishments.value = Array.isArray(list) ? list : [];
    })
    .catch(() => {
      activePartnerEstablishments.value = [];
    });

  if (!props.isGpsEnabled) {
    locationSource.value = 'fallback';
    return;
  }

  if (isLocationInBrazil.value) {
    launchedDirectCamera.value = true;
    showCamera.value = true;
  }

  if (hasRealPropGps()) {
    const lat = Number(props.currentLocation.latitude);
    const lng = Number(props.currentLocation.longitude);
    selectedLocation.latitude = lat;
    selectedLocation.longitude = lng;
    setGpsAnchorLocation(lat, lng);
    locationSource.value = 'device';
    updateAddress(lat, lng);
  } else {
    try {
      const coords = await requestUserLocation();
      selectedLocation.latitude = coords.latitude;
      selectedLocation.longitude = coords.longitude;
      setGpsAnchorLocation(coords.latitude, coords.longitude);
      locationSource.value = 'device';
      updateAddress(coords.latitude, coords.longitude);
    } catch {
      locationSource.value = 'fallback';
      streetName.value = '';
      streetNumber.value = '';
      currentRua.value = '';
      currentBairro.value = '';
      currentCidade.value = '';
      currentEstado.value = '';
      addressText.value = 'Localização aproximada (autorize o GPS ou ajuste no mapa)';
    }
  }
});

    const previewPhotosList = computed(() => {
      return [
        processedImageWebp.value,
        selectedNatureza.value !== 'urbana' ? secondProcessedImageWebp.value : ''
      ].filter(Boolean);
    });

    const currentPreviewPhoto = computed(() => {
      const list = previewPhotosList.value;
      if (list.length === 0) return processedImageWebp.value;
      return list[activePreviewPhotoIndex.value] || list[0];
    });

    const togglePreviewPhoto = () => {
      const list = previewPhotosList.value;
      if (list.length <= 1) return;
      activePreviewPhotoIndex.value = (activePreviewPhotoIndex.value + 1) % list.length;
    };

    const openSecondPhotoPicker = () => {
      secondPhotoError.value = '';
      if (!firstPhotoVehiclePlate.value) {
        secondPhotoError.value =
          'Não foi possível identificar a placa legível do veículo na 1ª foto. Para enviar 2 fotos, a placa precisa estar visível e legível nas duas fotos.';
        return;
      }
      showSecondPhotoPicker.value = true;
    };

    const triggerSecondCamera = () => {
      showSecondPhotoPicker.value = false;
      secondPhotoError.value = '';
      canReanalyzeSecondPhoto.value = false;
      isCapturingSecondPhoto.value = true;
      showCamera.value = true;
    };

    const triggerSecondGalleryPicker = () => {
      showSecondPhotoPicker.value = false;
      secondPhotoError.value = '';
      canReanalyzeSecondPhoto.value = false;
      secondGalleryInputRef.value?.click();
    };

    const removeSecondPhoto = () => {
      secondProcessedImageWebp.value = '';
      secondPhotoPossibleCredential.value = false;
      detectedPossibleCredential.value = Boolean(firstPhotoPossibleCredential.value);
      activePreviewPhotoIndex.value = 0;
      secondPhotoError.value = '';
      secondPhotoAdBlocked.value = false;
      canReanalyzeSecondPhoto.value = false;
      lastSecondSelectedFile.value = null;
      showSecondPhotoPicker.value = false;
    };

    const handleCameraCancel = () => {
      const wasDirect = launchedDirectCamera.value && !isCapturingSecondPhoto.value && !processedImageWebp.value;
      showCamera.value = false;
      isCapturingSecondPhoto.value = false;
      launchedDirectCamera.value = false;
      if (wasDirect) {
        emit('close');
        return 'closed';
      }
      return 'subview';
    };

onBeforeUnmount(() => {
  if (rawPreviewUrl.value) {
    URL.revokeObjectURL(rawPreviewUrl.value);
    rawPreviewUrl.value = '';
  }
  firstPhotoVehiclePlate.value = '';
  sessionPlateMemoryCache.clear();
  if (geocodeDebounceTimer) {
    clearTimeout(geocodeDebounceTimer);
    geocodeDebounceTimer = null;
  }
  if (addressValidationTimer) {
    clearTimeout(addressValidationTimer);
    addressValidationTimer = null;
  }
  if (radiusNoticeTimer) {
    clearTimeout(radiusNoticeTimer);
    radiusNoticeTimer = null;
  }
  if (gpsStatusTimer) {
    clearTimeout(gpsStatusTimer);
    gpsStatusTimer = null;
  }
  if (saveStallTimer) {
    clearTimeout(saveStallTimer);
    saveStallTimer = null;
  }
  analysisRunId += 1;
  saveRunId += 1;
  clearAnalysisTimeout();
  if (createdShareTimer) {
    clearTimeout(createdShareTimer);
    createdShareTimer = null;
  }
});

watch(() => props.currentLocation, (newVal) => {
  if (!newVal || !Number.isFinite(Number(newVal.latitude)) || !Number.isFinite(Number(newVal.longitude))) return;
  if (locationSource.value === 'fallback') {
    selectedLocation.latitude = Number(newVal.latitude);
    selectedLocation.longitude = Number(newVal.longitude);
    setGpsAnchorLocation(selectedLocation.latitude, selectedLocation.longitude);
    locationSource.value = 'device';
    updateAddress(selectedLocation.latitude, selectedLocation.longitude);
  }
}, { deep: true });

const resetToUpload = (reopenCamera = false) => {
  clearDraftMeta();
  if (rawPreviewUrl.value) {
    URL.revokeObjectURL(rawPreviewUrl.value);
    rawPreviewUrl.value = '';
  }
  if (addressValidationTimer) {
    clearTimeout(addressValidationTimer);
    addressValidationTimer = null;
  }
  step.value = 'upload';
  isApiError.value = false;
  isTimeoutError.value = false;
  showRestartConfirm.value = false;
  showLocationActions.value = false;
  secondPhotoAdBlocked.value = false;
  aiSuggestedVerificacao.value = '';
  canReanalyzeRejectedPhoto.value = false;
  errorMessage.value = '';
  saveError.value = '';
  addressEditError.value = '';
  isAdjustingLocation.value = false;
  isEditingAddress.value = false;
  hasManualAddressEdit.value = false;
  usedUnverifiedStreetNumberAdjustment.value = false;
  isValidatingAddress.value = false;
  processedImageWebp.value = '';
  secondProcessedImageWebp.value = '';
  activePreviewPhotoIndex.value = 0;
  showSecondPhotoPicker.value = false;
  isCapturingSecondPhoto.value = false;
  secondPhotoError.value = '';
  canReanalyzeSecondPhoto.value = false;
  lastSecondSelectedFile.value = null;
  firstPhotoHash.value = '';
  firstPhotoOptimizedBase64.value = '';
  firstPhotoVehiclePlate.value = '';
  detectedVerificacao.value = '';
  firstPhotoPossibleCredential.value = false;
  secondPhotoPossibleCredential.value = false;
  detectedPossibleCredential.value = false;
  detectedIsRearView.value = false;
  savedForCredentialReview.value = false;
  urbanDescricao.value = '';
  pendingVehicleVerification.value = '';
  pendingVehicleIsRearView.value = false;
  pendingVehiclePossibleCredential.value = false;
  showSwitchToTrafficModal.value = false;
  addressText.value = '';
  gpsStatusMessage.value = '';
  lastSelectedFile.value = null;
  photoOrigin.value = 'gallery';
  photoExifLocation.value = null;
  photoExifDate.value = null;
  lastGeocodedCoords.latitude = null;
  lastGeocodedCoords.longitude = null;
  if (isCoordinateInBrazilBounds(selectedLocation.latitude, selectedLocation.longitude)) {
    isLocationInBrazil.value = true;
  }
  isPreviewLightboxOpen.value = false;
  wasUrbanDescSuggestedByAi.value = false;
  lastMaskedPlatesCount.value = 0;
  lastMaskedFacesCount.value = 0;
  establishmentConfirmChoice.value = null;
  selectedEstablishmentFloor.value = '';
  if (reopenCamera && props.isGpsEnabled && isLocationInBrazil.value) {
    openCameraForFirstPhoto();
  }
};

const startNewIncident = () => {
  isAutoCategoryMode.value = true;
  launchedDirectCamera.value = false;
  resetToUpload(true);
};

const handleRetry = async () => {
  if (lastSelectedFile.value) {
    if (!rawPreviewUrl.value) {
      rawPreviewUrl.value = URL.createObjectURL(lastSelectedFile.value);
    }
    await processSelectedImage(lastSelectedFile.value);
  } else {
    resetToUpload();
  }
};

  const handleReanalyzeRejectedPhoto = async () => {
    if (lastSelectedFile.value && canReanalyzeRejectedPhoto.value) {
      if (!rawPreviewUrl.value) {
        rawPreviewUrl.value = URL.createObjectURL(lastSelectedFile.value);
      }
      await processSelectedImage(lastSelectedFile.value);
    } else {
      resetToUpload();
    }
  };

  const handleReanalyzeSecondPhoto = async () => {
    if (lastSecondSelectedFile.value && canReanalyzeSecondPhoto.value) {
      await processSecondSelectedImage(lastSecondSelectedFile.value);
    }
  };

        const handleRetrySecondPhotoWithAd = () => {
          if (!lastSecondSelectedFile.value) {
            secondPhotoAdBlocked.value = false;
            return;
          }
          pendingAdTarget.value = 'second';
          secondPhotoAdBlocked.value = false;
          void handleConfirmWatchRewardedAd();
        };

        // --- "Recomeçar" com confirmação inline (descarta fotos e endereço) ---
        const showRestartConfirm = ref(false);
        const restartBtnRef = ref(null);
        const restartCancelBtnRef = ref(null);

        const requestRestart = (intent = 'restart') => {
          if (isSaving.value) return;
          discardIntent.value = intent;
          showRestartConfirm.value = true;
          nextTick(() => restartCancelBtnRef.value?.focus());
        };

        const cancelRestart = () => {
          showRestartConfirm.value = false;
          nextTick(() => restartBtnRef.value?.focus());
        };

        const confirmRestart = () => {
          const intent = discardIntent.value;
          showRestartConfirm.value = false;
          clearDraftMeta();
          if (intent === 'close') {
            emit('close');
            return;
          }
          resetToUpload(true);
        };

const handleFileSelected = async (e) => {
  const target = e.target;
  const file = target.files?.[0];
  if (file) {
    photoOrigin.value = 'gallery';
    if (rawPreviewUrl.value) {
      URL.revokeObjectURL(rawPreviewUrl.value);
    }
    rawPreviewUrl.value = URL.createObjectURL(file);
    lastSelectedFile.value = file;
    await processSelectedImage(file);
  }
  target.value = '';
};

    const handleSecondFileSelected = async (e) => {
      const target = e.target;
      const file = target.files?.[0];
      if (file) {
        await processSecondSelectedImage(file);
      }
      target.value = '';
    };

const handlePhotoTaken = async (file) => {
  const capturingSecond = isCapturingSecondPhoto.value;
  showCamera.value = false;
  isCapturingSecondPhoto.value = false;
  if (file) {
    if (capturingSecond) {
      await processSecondSelectedImage(file);
      return;
    }
    photoOrigin.value = 'camera';
    if (rawPreviewUrl.value) {
      URL.revokeObjectURL(rawPreviewUrl.value);
    }
    rawPreviewUrl.value = URL.createObjectURL(file);
    lastSelectedFile.value = file;
    await processSelectedImage(file);
  }
};

const processSelectedImage = async (file, { skipAdGate = false } = {}) => {
  const runId = beginAnalysisRun('first');
  const isStale = () => runId !== analysisRunId;

  step.value = 'analyzing';
  isAnalyzing.value = true;
  isApiError.value = false;
  isTimeoutError.value = false;
  canReanalyzeRejectedPhoto.value = false;
  errorMessage.value = '';
  secondProcessedImageWebp.value = '';
  activePreviewPhotoIndex.value = 0;
  showSecondPhotoPicker.value = false;
  secondPhotoError.value = '';
  secondPhotoAdBlocked.value = false;
  canReanalyzeSecondPhoto.value = false;
  lastSecondSelectedFile.value = null;
  firstPhotoHash.value = '';
  firstPhotoOptimizedBase64.value = '';
  firstPhotoVehiclePlate.value = '';
  firstPhotoPossibleCredential.value = false;
  secondPhotoPossibleCredential.value = false;
  detectedPossibleCredential.value = false;
  detectedIsRearView.value = false;
  pendingVehicleVerification.value = '';
  pendingVehicleIsRearView.value = false;
  pendingVehiclePossibleCredential.value = false;
  analyzingStatusText.value = 'Identificando localização...';

  try {
    // 1. Tentar obter metadados EXIF da foto (coordenadas GPS + data/hora de captura)
    const exifMetadata = await extractPhotoMetadata(file);
    if (isStale()) return;
    let exifLocation = exifMetadata.location;
    if (exifLocation) {
      const exifInBrazil = await checkIfCoordsInBrazil(exifLocation.latitude, exifLocation.longitude);
      if (isStale()) return;
      if (!exifInBrazil) {
        // Se o EXIF da imagem apontar para fora do Brasil (ex: metadado corrompido ou imagem sem EXIF local válido),
        // descarta o EXIF para priorizar o GPS real do dispositivo/mapa
        exifLocation = null;
      }
    }
    photoExifLocation.value = exifLocation;
    photoExifDate.value = exifMetadata.capturedAt;

    if (exifLocation) {
      selectedLocation.latitude = exifLocation.latitude;
      selectedLocation.longitude = exifLocation.longitude;
      setGpsAnchorLocation(exifLocation.latitude, exifLocation.longitude);
      locationSource.value = 'exif';
      // Atualiza a âncora com o GPS ao vivo apenas se estiver próximo da foto
      try {
        const liveGps = await requestUserLocation();
        const distFromExif = getDistanceMeters(
          exifLocation.latitude,
          exifLocation.longitude,
          liveGps.latitude,
          liveGps.longitude
        );
        if (distFromExif <= MAX_ADJUST_RADIUS_METERS) {
          setGpsAnchorLocation(liveGps.latitude, liveGps.longitude);
        }
      } catch {}
    } else {
      // Foto sem metadados GPS válidos no Brasil (câmera HTML5 ou upload do WhatsApp/Galeria):
      // Tentar capturar o GPS do dispositivo ao vivo
      try {
        const liveGps = await requestUserLocation();
        selectedLocation.latitude = liveGps.latitude;
        selectedLocation.longitude = liveGps.longitude;
        setGpsAnchorLocation(liveGps.latitude, liveGps.longitude);
        locationSource.value = 'device';
      } catch (gpsErr) {
        console.warn('[CreateIncidentModal] GPS ao vivo indisponível, mantendo posição aproximada:', gpsErr);
        const seed = getSafeSeedCoords();
        selectedLocation.latitude = seed.latitude;
        selectedLocation.longitude = seed.longitude;
        setGpsAnchorLocation(seed.latitude, seed.longitude);
        locationSource.value = hasRealPropGps() ? 'device' : 'fallback';
      }
    }
    if (isStale()) return;

    // Trava geográfica: rejeita imediatamente se a localização selecionada ou âncora estiverem fora do Brasil
    if (locationSource.value !== 'fallback') {
      const inBrazil = await checkIfCoordsInBrazil(selectedLocation.latitude, selectedLocation.longitude);
      const anchorInBrazil = await checkIfCoordsInBrazil(gpsAnchorLocation.latitude, gpsAnchorLocation.longitude);
      if (isStale()) return;
      if (!inBrazil || !anchorInBrazil) {
        isLocationInBrazil.value = false;
        isApiError.value = false;
        canReanalyzeRejectedPhoto.value = false;
        step.value = 'error';
        errorMessage.value = OUTSIDE_BRAZIL_ERROR_MSG;
        return;
      }
      isLocationInBrazil.value = true;
    }

    // Iniciar busca pelo nome da rua apenas se não for fallback sem localização real
    if (locationSource.value === 'fallback') {
      streetName.value = '';
      streetNumber.value = '';
      currentRua.value = '';
      currentBairro.value = '';
      currentCidade.value = '';
      currentEstado.value = '';
      addressText.value = 'Localização pendente (autorize o GPS ou ajuste no mapa)';
      currentAddressPromise = Promise.resolve(null);
    } else {
      currentAddressPromise = updateAddress(selectedLocation.latitude, selectedLocation.longitude);
    }

    // 2. Redimensionar previamente a imagem para envio rápido e leve à IA (~250KB)
    analyzingStatusText.value = 'Otimizando imagem...';
    const optimizedBase64 = await prepareImageForGemini(file);
    if (isStale()) return;

    const effectiveNaturezaForAi = isAutoCategoryMode.value ? 'urbana' : selectedNatureza.value;

    let cacheKey = null;
    let analysis = null;
    let attemptsUsed = 0;
    let computedHash = '';
    try {
      computedHash = await computeFileSha256(file);
      cacheKey = `${computedHash}_${effectiveNaturezaForAi === 'urbana' ? 'urbana_v3' : 'infracao_veicular_v2'}`;
      const cachedAiRejection = getCachedAiGeneratedRejection(computedHash);
      if (cachedAiRejection) {
        analysis = cachedAiRejection;
      } else {
      const cachedEntry = getCachedGeminiAnalysisEntry(cacheKey);
      if (cachedEntry) {
        const cachedData = cachedEntry.data;
        const prevAttempts = cachedEntry.attempts;
        const wasRejected = isFirstPhotoAnalysisRejected(cachedData, effectiveNaturezaForAi);
        const isInappropriate = isInappropriatePhotoRejection(cachedData);
        const isAiGenerated = isAiGeneratedPhotoRejection(cachedData);
        const needsPlateRefreshAfterReload =
          !wasRejected &&
          (cachedData.vehiclePlate === undefined ||
            (effectiveNaturezaForAi === 'urbana' &&
              cachedData.hasTrafficInfractionVehicle &&
              cachedData.isRearView === undefined));

        const canAttemptAgain =
          wasRejected &&
          !isInappropriate &&
          !isAiGenerated &&
          prevAttempts < MAX_GEMINI_ANALYSIS_ATTEMPTS;

        if (!canAttemptAgain && !needsPlateRefreshAfterReload) {
          analysis = cachedData;
          attemptsUsed = prevAttempts;
          analyzingStatusText.value = 'Verificação já concluída anteriormente...';
        } else {
          attemptsUsed = prevAttempts;
        }
      }
      }
    } catch (hashErr) {
      console.warn('[CreateIncidentModal] Erro ao consultar cache da imagem:', hashErr);
    }
    if (isStale()) return;

    if (!analysis) {
      if (!skipAdGate && shouldShowRewardedGate()) {
        const pausedForAd = await checkAndPromptRewardedAd('first', isStale);
        if (pausedForAd) return;
      }

      analyzingStatusText.value = isAutoCategoryMode.value
        ? 'Identificando o tipo de ocorrência e privacidade...'
        : (effectiveNaturezaForAi === 'urbana'
          ? 'Analisando acessibilidade urbana e privacidade...'
          : 'Analisando veículo e privacidade...');
      analysis = await analyzeIncidentImage(geminiClient, optimizedBase64, effectiveNaturezaForAi);
      if (isStale()) return;
      attemptsUsed = attemptsUsed + 1;

      if (analysis && !analysis.apiError) {
        recordCompletedAiValidation(validationAdUnit.value);
        if (cacheKey) {
          saveGeminiAnalysisCache(cacheKey, analysis, attemptsUsed);
        }
      }
    }

    if (analysis.apiError) {
      isApiError.value = true;
      canReanalyzeRejectedPhoto.value = false;
      step.value = 'error';
      errorMessage.value = analysis.rejectionReason || 'Instabilidade temporária no serviço de IA. Por favor, tente novamente.';
      return;
    }

    if (isAiGeneratedPhotoRejection(analysis)) {
      isApiError.value = false;
      canReanalyzeRejectedPhoto.value = false;
      lastSelectedFile.value = null;
      step.value = 'error';
      errorMessage.value =
        analysis.rejectionReason ||
        'Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.';
      return;
    }

    if (effectiveNaturezaForAi === 'urbana') {
      if (isInappropriatePhotoRejection(analysis)) {
        isApiError.value = false;
        canReanalyzeRejectedPhoto.value = false;
        step.value = 'error';
        errorMessage.value = INAPPROPRIATE_PHOTO_MSG;
        return;
      }

      if (analysis.isUrbanEnvironment === false) {
        isApiError.value = false;
        canReanalyzeRejectedPhoto.value = attemptsUsed < MAX_GEMINI_ANALYSIS_ATTEMPTS;
        step.value = 'error';
        errorMessage.value = analysis.rejectionReason || 'A foto enviada não parece mostrar uma calçada, via pública ou estacionamento.';
        return;
      }

      firstPhotoHash.value = computedHash || '';
      firstPhotoOptimizedBase64.value = optimizedBase64;
      firstPhotoVehiclePlate.value = normalizeVehiclePlate(analysis.vehiclePlate);
      const suggestedVerif = normalizeVerificacao(analysis.verification);
      const suggestedDesc = (analysis.urbanDescription || '').trim().slice(0, 300);
      pendingVehicleIsRearView.value = Boolean(analysis.isRearView);
      pendingVehiclePossibleCredential.value = Boolean(analysis.possibleCredential);

      if (isAutoCategoryMode.value && analysis.hasTrafficInfractionVehicle) {
        selectedNatureza.value = 'infracao_veicular';
        detectedVerificacao.value = suggestedVerif;
        aiSuggestedVerificacao.value = suggestedVerif;
        pendingVehicleVerification.value = suggestedVerif;
        urbanDescricao.value = suggestedDesc;
        wasUrbanDescSuggestedByAi.value = Boolean(suggestedDesc);
        firstPhotoPossibleCredential.value = pendingVehiclePossibleCredential.value;
        detectedPossibleCredential.value = firstPhotoPossibleCredential.value;
        detectedIsRearView.value = pendingVehicleIsRearView.value;
        showSwitchToTrafficModal.value = false;
      } else {
        selectedNatureza.value = 'urbana';
        urbanDescricao.value = suggestedDesc;
        wasUrbanDescSuggestedByAi.value = Boolean(suggestedDesc);
        pendingVehicleVerification.value = suggestedVerif;
        detectedVerificacao.value = '';
        firstPhotoPossibleCredential.value = false;
        secondPhotoPossibleCredential.value = false;
        detectedPossibleCredential.value = false;
        detectedIsRearView.value = false;
        showSwitchToTrafficModal.value = !isAutoCategoryMode.value && Boolean(analysis.hasTrafficInfractionVehicle);
      }
    } else {
      const normalizedVerif = normalizeVerificacao(analysis.verification);
      if (isInappropriatePhotoRejection(analysis)) {
        isApiError.value = false;
        canReanalyzeRejectedPhoto.value = false;
        step.value = 'error';
        errorMessage.value = INAPPROPRIATE_PHOTO_MSG;
        return;
      }

      if (!analysis.hasVehicle && normalizedVerif !== 'transferencia' && normalizedVerif !== 'rampa') {
        isApiError.value = false;
        canReanalyzeRejectedPhoto.value = attemptsUsed < MAX_GEMINI_ANALYSIS_ATTEMPTS;
        step.value = 'error';
        errorMessage.value =
          (analysis.rejectionReason || '').replace(/vaga auditada/gi, 'vaga reservada') ||
          'Não identificamos um veículo na vaga reservada. Afaste um pouco para mostrar o carro e a sinalização.';
        return;
      }

      detectedVerificacao.value = normalizedVerif;
      aiSuggestedVerificacao.value = normalizedVerif;
      firstPhotoPossibleCredential.value = Boolean(analysis.possibleCredential);
      secondPhotoPossibleCredential.value = false;
      detectedPossibleCredential.value = firstPhotoPossibleCredential.value;
      detectedIsRearView.value = Boolean(analysis.isRearView);
      firstPhotoHash.value = computedHash || '';
      firstPhotoOptimizedBase64.value = optimizedBase64;
      firstPhotoVehiclePlate.value = normalizeVehiclePlate(analysis.vehiclePlate);
      urbanDescricao.value = '';
      wasUrbanDescSuggestedByAi.value = false;
      pendingVehicleVerification.value = '';
      pendingVehicleIsRearView.value = Boolean(analysis.isRearView);
      pendingVehiclePossibleCredential.value = Boolean(analysis.possibleCredential);
      showSwitchToTrafficModal.value = false;
    }

    lastMaskedPlatesCount.value = Array.isArray(analysis.plates) ? analysis.plates.length : 0;
    lastMaskedFacesCount.value = Array.isArray(analysis.faces) ? analysis.faces.length : 0;

    // 4. Se aprovado: queimar o blur pesado no Canvas e comprimir em WebP de alta definição
    analyzingStatusText.value = 'Aplicando desfoque pesado nas placas e rostos...';
    const finalWebp = await blurSensitiveContentAndCompress(
      optimizedBase64,
      analysis.plates,
      analysis.faces
    );
    if (isStale()) return;

    if (currentAddressPromise) {
      analyzingStatusText.value = 'Obtendo endereço e numeração...';
      try {
        await Promise.race([
          currentAddressPromise,
          new Promise((resolve) => setTimeout(resolve, 3500))
        ]);
      } catch {}
      if (isStale()) return;
    }

    processedImageWebp.value = finalWebp;
    activePreviewPhotoIndex.value = 0;
    step.value = 'preview';
  } catch (err) {
    if (isStale()) return;
    console.error('Erro no processamento da imagem:', err?.name || 'erro');
    isApiError.value = true;
    canReanalyzeRejectedPhoto.value = false;
    step.value = 'error';
    errorMessage.value = 'Falha ao processar e anonimizar a foto enviada. Tente novamente.';
  } finally {
    // Execuções canceladas/expiradas já tiveram o estado tratado por quem as invalidou
    if (!isStale()) {
      clearAnalysisTimeout();
      isAnalyzing.value = false;
      isPreparingValidationAd.value = false;
    }
  }
};

    const processSecondSelectedImage = async (file, { skipAdGate = false } = {}) => {
      lastSecondSelectedFile.value = file;
      secondPhotoError.value = '';
      secondPhotoAdBlocked.value = false;
      canReanalyzeSecondPhoto.value = false;
      showSecondPhotoPicker.value = false;

      if (!firstPhotoVehiclePlate.value) {
        secondPhotoError.value =
          'Não foi possível identificar a placa legível do veículo na 1ª foto. Para enviar 2 fotos, a placa precisa estar visível e legível nas duas fotos.';
        return;
      }

      let secondHash = '';
      try {
        secondHash = await computeFileSha256(file);
      } catch { }

      if (secondHash && firstPhotoHash.value && secondHash === firstPhotoHash.value) {
        secondPhotoError.value = 'A 2ª foto precisa ser diferente da 1ª foto.';
        return;
      }

      const runId = beginAnalysisRun('second');
      const isStale = () => runId !== analysisRunId;
      const previousRawPreviewUrl = rawPreviewUrl.value;
      secondPhotoRunRestore = { previousRawPreviewUrl };
      rawPreviewUrl.value = URL.createObjectURL(file);
      step.value = 'analyzing';
      isAnalyzing.value = true;
      analyzingStatusText.value = 'Otimizando 2ª foto...';

      try {
        const secondOptimizedBase64 = await prepareImageForGemini(file);
        if (isStale()) return;

        if (firstPhotoOptimizedBase64.value) {
          const visuallySame = await areImagesVisuallyIdentical(
            firstPhotoOptimizedBase64.value,
            secondOptimizedBase64
          );
          if (isStale()) return;
          if (visuallySame) {
            secondPhotoError.value = 'A 2ª foto é igual ou muito semelhante à 1ª foto. Envie uma foto diferente do veículo.';
            step.value = 'preview';
            return;
          }
        }

        const secondCacheKey = secondHash ? `${secondHash}_second_traffic_v2` : null;
        let secondAnalysis = null;
        let secondAttemptsUsed = 0;
        const cachedSecondAiRejection = getCachedAiGeneratedRejection(secondHash);
        if (cachedSecondAiRejection) {
          secondAnalysis = cachedSecondAiRejection;
        } else if (secondCacheKey) {
          const cachedSecondEntry = getCachedGeminiAnalysisEntry(secondCacheKey);
          if (cachedSecondEntry) {
            const cachedSecondData = cachedSecondEntry.data;
            const prevSecondAttempts = cachedSecondEntry.attempts;
            const cachedSecondPlate = normalizeVehiclePlate(cachedSecondData.vehiclePlate);
            const isSecondPlateMismatch = Boolean(
              cachedSecondPlate &&
              firstPhotoVehiclePlate.value &&
              cachedSecondPlate !== firstPhotoVehiclePlate.value
            );
            const wasSecondRejected = isSecondPhotoAnalysisRejected(cachedSecondData, firstPhotoVehiclePlate.value);
            const isSecondInappropriate = isInappropriatePhotoRejection(cachedSecondData);
            const isSecondAiGenerated = isAiGeneratedPhotoRejection(cachedSecondData);
            const needsSecondPlateRefreshAfterReload =
              !wasSecondRejected &&
              (cachedSecondData.vehiclePlate === undefined ||
                cachedSecondData.possibleCredential === undefined);
            const canSecondAttemptAgain =
              wasSecondRejected &&
              !isSecondInappropriate &&
              !isSecondAiGenerated &&
              !isSecondPlateMismatch &&
              prevSecondAttempts < MAX_GEMINI_ANALYSIS_ATTEMPTS;

            if (!canSecondAttemptAgain && !needsSecondPlateRefreshAfterReload) {
              secondAnalysis = cachedSecondData;
              secondAttemptsUsed = prevSecondAttempts;
            } else {
              secondAttemptsUsed = prevSecondAttempts;
            }
          }
        }

        if (!secondAnalysis) {
          if (!skipAdGate && shouldShowRewardedGate()) {
            const pausedForAd = await checkAndPromptRewardedAd('second', isStale);
            if (pausedForAd) return;
          }
          analyzingStatusText.value = 'Verificando placa, credencial e aplicando máscaras na 2ª foto...';
          secondAnalysis = await analyzeSecondTrafficPhoto(geminiClient, secondOptimizedBase64);
          if (isStale()) return;
          secondAttemptsUsed = secondAttemptsUsed + 1;
          if (secondAnalysis && !secondAnalysis.apiError) {
            recordCompletedAiValidation(validationAdUnit.value);
            if (secondCacheKey) {
              saveGeminiAnalysisCache(secondCacheKey, secondAnalysis, secondAttemptsUsed);
            }
          }
        }

        if (secondAnalysis.apiError) {
          canReanalyzeSecondPhoto.value = true;
          secondPhotoError.value =
            secondAnalysis.rejectionReason ||
            'Instabilidade temporária no serviço de IA ao analisar a 2ª foto. Tente novamente.';
          step.value = 'preview';
          return;
        }

        if (isAiGeneratedPhotoRejection(secondAnalysis)) {
          canReanalyzeSecondPhoto.value = false;
          lastSecondSelectedFile.value = null;
          secondPhotoError.value =
            secondAnalysis.rejectionReason ||
            'A 2ª foto foi identificada como gerada por IA e não é permitida. Envie uma foto real.';
          step.value = 'preview';
          return;
        }

        if (isInappropriatePhotoRejection(secondAnalysis)) {
          canReanalyzeSecondPhoto.value = false;
          secondPhotoError.value = INAPPROPRIATE_PHOTO_MSG;
          step.value = 'preview';
          return;
        }

        const secondPlate = normalizeVehiclePlate(secondAnalysis.vehiclePlate);
        if (!secondPlate) {
          canReanalyzeSecondPhoto.value = secondAttemptsUsed < MAX_GEMINI_ANALYSIS_ATTEMPTS;
          secondPhotoError.value =
            'Não foi possível identificar a placa legível do veículo na 2ª foto. A placa precisa estar visível e legível nas duas fotos.';
          step.value = 'preview';
          return;
        }

        if (secondPlate !== firstPhotoVehiclePlate.value) {
          canReanalyzeSecondPhoto.value = false;
          secondPhotoError.value =
            'A placa identificada na 2ª foto não corresponde à placa do veículo da 1ª foto.';
          step.value = 'preview';
          return;
        }

        analyzingStatusText.value = 'Aplicando desfoque pesado nas placas e rostos da 2ª foto...';
        const finalSecondWebp = await blurSensitiveContentAndCompress(
          secondOptimizedBase64,
          secondAnalysis.plates,
          secondAnalysis.faces
        );
        if (isStale()) return;

        secondPhotoPossibleCredential.value = Boolean(secondAnalysis.possibleCredential);
        detectedPossibleCredential.value = Boolean(
          firstPhotoPossibleCredential.value || secondPhotoPossibleCredential.value
        );
        secondProcessedImageWebp.value = finalSecondWebp;
        activePreviewPhotoIndex.value = 1;
        secondPhotoError.value = '';
        canReanalyzeSecondPhoto.value = false;
        step.value = 'preview';
      } catch (err) {
        if (isStale()) return;
        console.error('Erro no processamento da 2ª imagem:', err?.name || 'erro');
        canReanalyzeSecondPhoto.value = true;
        secondPhotoError.value = 'Falha ao processar e anonimizar a 2ª foto enviada. Tente novamente.';
        step.value = 'preview';
      } finally {
        // Se a execução foi cancelada/expirou, o estado já foi restaurado por quem a invalidou
        if (!isStale()) {
          restoreAfterSecondPhotoRun();
          clearAnalysisTimeout();
          isAnalyzing.value = false;
          isPreparingValidationAd.value = false;
        }
      }
    };

const fileToBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
};

const toggleAdjustLocation = () => {
  isAdjustingLocation.value = !isAdjustingLocation.value;
  if (locationSource.value === 'fallback') {
    locationSource.value = 'manual';
  }
  if (!currentCidade.value || !currentEstado.value || !currentRua.value || !streetNumber.value) {
    if (geocodeDebounceTimer) {
      clearTimeout(geocodeDebounceTimer);
      geocodeDebounceTimer = null;
    }
    currentAddressPromise = updateAddress(selectedLocation.latitude, selectedLocation.longitude);
  }
};

let radiusNoticeTimer = null;

const handleRadiusLimitReached = () => {
  gpsStatusIsError.value = false;
  gpsStatusMessage.value = `Limite máximo de ${MAX_ADJUST_RADIUS_METERS}m da localização GPS atingido.`;
  if (radiusNoticeTimer) clearTimeout(radiusNoticeTimer);
  radiusNoticeTimer = setTimeout(() => {
    if (gpsStatusMessage.value.includes('Limite máximo')) {
      gpsStatusMessage.value = '';
    }
  }, 3500);
};

const handleMiniMapGpsFound = (coords) => {
  if (!coords) return;
  setGpsAnchorLocation(coords.latitude, coords.longitude);
  selectedLocation.latitude = coords.latitude;
  selectedLocation.longitude = coords.longitude;
  locationSource.value = 'device';
  hasManualAddressEdit.value = false;
  addressEditError.value = '';
  saveError.value = '';
  updateAddress(coords.latitude, coords.longitude);
};

const handlePinChange = (newLoc) => {
  const checked = clampCoordsToAnchor(newLoc.latitude, newLoc.longitude);
  if (checked.clamped || newLoc.clamped) {
    handleRadiusLimitReached();
  }

  const refLat = lastGeocodedCoords.latitude ?? selectedLocation.latitude;
  const refLng = lastGeocodedCoords.longitude ?? selectedLocation.longitude;
  const latDiff = Math.abs(checked.latitude - refLat);
  const lngDiff = Math.abs(checked.longitude - refLng);
  const hasMoved = latDiff > 0.000008 || lngDiff > 0.000008;

  selectedLocation.latitude = checked.latitude;
  selectedLocation.longitude = checked.longitude;

  // Atualiza e busca o endereço imediatamente após qualquer movimento do pino no mapa (mesmo sem clicar em "Concluir Ajuste")
  if (hasMoved || !currentCidade.value || !currentEstado.value || !currentRua.value || !streetNumber.value) {
    if (hasMoved) {
      locationSource.value = 'manual';
      hasManualAddressEdit.value = false;
      addressEditError.value = '';
      saveError.value = '';
      streetName.value = '';
      streetNumber.value = '';
      currentRua.value = '';
      currentBairro.value = '';
      addressText.value = 'Buscando endereço...';
    }
    isResolvingAddress.value = true;

    if (geocodeDebounceTimer) clearTimeout(geocodeDebounceTimer);
    geocodeDebounceTimer = setTimeout(() => {
      geocodeDebounceTimer = null;
      currentAddressPromise = updateAddress(checked.latitude, checked.longitude);
    }, 150);
  }
};

const handleSaveIncident = async () => {
  isSaving.value = true;
  saveError.value = '';

  // 1. Se ainda houver debounce ativo do pino (ex: usuário moveu no mapa e clicou em Salvar sem clicar em Concluir Ajuste),
  // cancela o debounce e dispara a busca imediatamente para a posição atual do pino
  if (geocodeDebounceTimer) {
    clearTimeout(geocodeDebounceTimer);
    geocodeDebounceTimer = null;
    currentAddressPromise = updateAddress(selectedLocation.latitude, selectedLocation.longitude);
  }

  // 2. Se a busca de endereço estiver em andamento, aguarda finalizar antes de ler os campos
  if (currentAddressPromise) {
    try {
      await currentAddressPromise;
    } catch {}
  }

  // Garante que se o pino no mapa mudou em relação ao último endereço geocodificado, o novo endereço seja buscado agora
  const needsFreshGeocode =
    lastGeocodedCoords.latitude === null ||
    Math.abs(selectedLocation.latitude - lastGeocodedCoords.latitude) > 0.000008 ||
    Math.abs(selectedLocation.longitude - lastGeocodedCoords.longitude) > 0.000008;
  if (needsFreshGeocode && !hasManualAddressEdit.value) {
    try {
      currentAddressPromise = updateAddress(selectedLocation.latitude, selectedLocation.longitude);
      await currentAddressPromise;
    } catch {}
  }

  const editedRua = composeRuaWithNumber(streetName.value, streetNumber.value);
  if (hasManualAddressEdit.value && editedRua) {
    currentRua.value = editedRua;
  }

  const screenRua = (currentRua.value || '').trim();
  const screenBairro = (currentBairro.value || '').trim();
  const screenCidade = (currentCidade.value || '').trim();
  const screenEstado = (currentEstado.value || '').trim();
  const screenAddress = (addressText.value || '').trim();

  // Restaura e valida edição manual caso o usuário tenha editado os campos de rua/número/bairro
  if (hasManualAddressEdit.value) {
    if (addressValidationTimer) {
      clearTimeout(addressValidationTimer);
      addressValidationTimer = null;
    }
    if (editedRua) currentRua.value = editedRua;
    if (screenBairro) currentBairro.value = screenBairro;

    const validation = await validateTypedAddressRadius();
    if (!validation.valid) {
      isSaving.value = false;
      isEditingAddress.value = true;
      return;
    }
  }

  // 3. Se ainda estiver no fallback (usuário não mexeu no mapa e foto sem EXIF) e ainda sem Cidade/Estado na tela, tenta pegar o GPS ao vivo
  if (locationSource.value === 'fallback' && (!currentCidade.value?.trim() || !currentEstado.value?.trim()) && (!screenCidade || !screenEstado)) {
    gpsStatusIsError.value = false;
    gpsStatusMessage.value = 'Solicitando autorização do GPS para confirmar localização...';
    try {
      const gpsCoords = await requestUserLocation();
      selectedLocation.latitude = gpsCoords.latitude;
      selectedLocation.longitude = gpsCoords.longitude;
      locationSource.value = 'device';
      gpsStatusMessage.value = 'GPS autorizado! Identificando Cidade e Estado...';
      await updateAddress(gpsCoords.latitude, gpsCoords.longitude);
    } catch (gpsErr) {
      console.warn('[CreateIncidentModal] GPS indisponível no fallback, resolvendo endereço da coordenada selecionada:', gpsErr);
    }
  }

  // 4. Garantia de resolução: se Rua, Bairro, Cidade ou Estado ainda estiverem vazios para a coordenada selecionada, busca diretamente
  if (!currentCidade.value?.trim() || !currentEstado.value?.trim() || !currentRua.value?.trim() || !currentBairro.value?.trim()) {
    try {
      const details = await getAddressDetailsFromCoords(selectedLocation.latitude, selectedLocation.longitude);
      if (details.rua && !currentRua.value) syncFieldsFromRua(details.rua);
      if (details.bairro && !currentBairro.value) currentBairro.value = details.bairro;
      if (details.cidade && !currentCidade.value) currentCidade.value = details.cidade;
      if (details.estado && !currentEstado.value) currentEstado.value = details.estado;
      if (details.formattedAddress && (!addressText.value || addressText.value.startsWith('Lat:'))) {
        addressText.value = details.formattedAddress;
      }
    } catch {}
  }

  // 5. Extração complementar do texto do endereço caso necessário
  if ((!currentCidade.value?.trim() || !currentEstado.value?.trim() || !currentRua.value?.trim() || !currentBairro.value?.trim()) && (addressText.value || screenAddress)) {
    const fromText = extractCityAndStateFromText(addressText.value || screenAddress);
    if (fromText.rua && !currentRua.value) syncFieldsFromRua(fromText.rua);
    if (fromText.bairro && !currentBairro.value) currentBairro.value = fromText.bairro;
    if (fromText.cidade && !currentCidade.value) currentCidade.value = fromText.cidade;
    if (fromText.estado && !currentEstado.value) currentEstado.value = fromText.estado;
  }

  let finalRua = (
    (hasManualAddressEdit.value && editedRua ? editedRua : '') ||
    currentRua.value ||
    screenRua ||
    (addressText.value ? extractCityAndStateFromText(addressText.value).rua : '') ||
    (screenAddress ? extractCityAndStateFromText(screenAddress).rua : '') ||
    ''
  ).trim();
  let finalBairro = (
    (hasManualAddressEdit.value && screenBairro ? screenBairro : '') ||
    currentBairro.value ||
    screenBairro ||
    (addressText.value ? extractCityAndStateFromText(addressText.value).bairro : '') ||
    (screenAddress ? extractCityAndStateFromText(screenAddress).bairro : '') ||
    ''
  ).trim();
  let finalCidade = (
    currentCidade.value ||
    screenCidade ||
    (addressText.value ? extractCityAndStateFromText(addressText.value).cidade : '') ||
    (screenAddress ? extractCityAndStateFromText(screenAddress).cidade : '') ||
    ''
  ).trim();
  let finalEstado = (
    currentEstado.value ||
    screenEstado ||
    (addressText.value ? extractCityAndStateFromText(addressText.value).estado : '') ||
    (screenAddress ? extractCityAndStateFromText(screenAddress).estado : '') ||
    ''
  ).trim();

  if (finalRua) currentRua.value = finalRua;
  if (finalBairro) currentBairro.value = finalBairro;
  if (finalCidade) currentCidade.value = finalCidade;
  if (finalEstado) currentEstado.value = finalEstado;

  if (!finalCidade || !finalEstado) {
    isSaving.value = false;
    gpsStatusIsError.value = true;
    gpsStatusMessage.value = 'Não foi possível identificar cidade e estado neste ponto.';
    saveError.value = 'A cidade e o estado são obrigatórios. Use "Usar meu GPS atual" ou ajuste o pino para uma rua próxima.';
    return;
  }

  // Trava geográfica final: não permite finalizar a inclusão se o país não for Brasil
  const selectedInBrazil = await checkIfCoordsInBrazil(selectedLocation.latitude, selectedLocation.longitude);
  const anchorInBrazil =
    locationSource.value === 'fallback'
      ? true
      : await checkIfCoordsInBrazil(gpsAnchorLocation.latitude, gpsAnchorLocation.longitude);
  const hasValidBrazilUf = !finalEstado || isValidBrazilUF(finalEstado);

  if (!selectedInBrazil || !anchorInBrazil || (!hasValidBrazilUf && !isCoordinateInBrazilBounds(selectedLocation.latitude, selectedLocation.longitude))) {
    isLocationInBrazil.value = false;
    isSaving.value = false;
    saveError.value = OUTSIDE_BRAZIL_ERROR_MSG;
    return;
  }
  isLocationInBrazil.value = true;

  const classificacao = computeIncidentClassification();
  const verificacao =
    selectedNatureza.value === 'urbana' ? '' : normalizeVerificacao(detectedVerificacao.value);
  const finalDescricao = selectedNatureza.value === 'urbana'
    ? (urbanDescricao.value || '').trim().slice(0, 300)
    : '';
  const isPossibleCredential = selectedNatureza.value !== 'urbana' && Boolean(detectedPossibleCredential.value);

  const timestampIso = new Date().toISOString();

  const currentSaveRun = ++saveRunId;
  savePhaseText.value = 'Preparando foto...';
  canForceCancelSave.value = false;
  if (saveStallTimer) clearTimeout(saveStallTimer);
  saveStallTimer = setTimeout(() => {
    if (isSaving.value && currentSaveRun === saveRunId) {
      canForceCancelSave.value = true;
    }
  }, 15000);

  try {
    const serverImageWebp = await resizeImageForServer(processedImageWebp.value);
    const serverImageWebp2 =
      selectedNatureza.value !== 'urbana' && secondProcessedImageWebp.value
        ? await resizeImageForServer(secondProcessedImageWebp.value)
        : '';
    if (currentSaveRun !== saveRunId) return;

    let possivelDuplicidade = false;
    let duplicidadeDeId = '';
    let rotuloDuplicidade = '';
    let motivoDuplicidade = '';

    if (!isPossibleCredential && selectedNatureza.value !== 'urbana' && geminiClient && serverImageWebp) {
      savePhaseText.value = 'Verificando registros próximos...';
      try {
        await withTimeout(
          (async () => {
            const recentNearby = await findRecentNearbyTrafficIncidents(
              selectedLocation.latitude,
              selectedLocation.longitude,
              2 * 60 * 1000,
              10
            );
            for (const candidate of recentNearby) {
              const existingImgBase64 = await fetchIncidentImageAsBase64(candidate);
              if (!existingImgBase64) continue;
              const comparison = await compareVehicleDuplicityWithGemini(
                geminiClient,
                existingImgBase64,
                serverImageWebp
              );
              if (comparison.isPossibleDuplicate) {
                possivelDuplicidade = true;
                duplicidadeDeId = String(candidate.duplicidade_de_id || candidate.id || '').trim();
                rotuloDuplicidade = 'Possível duplicidade';
                motivoDuplicidade = String(comparison.reason || '').trim();
                break;
              }
            }
          })(),
          6000,
          'duplicity'
        );
      } catch (dupErr) {
        console.warn('[CreateIncidentModal] Aviso na verificação anti-duplicidade:', dupErr);
      }
    }
    if (currentSaveRun !== saveRunId) return;

    const confirmedEstablishmentFloor =
      establishmentConfirmChoice.value === 'yes' && selectedEstablishmentFloor.value
        ? String(selectedEstablishmentFloor.value).trim()
        : '';
    const refusedEstablishmentId =
      establishmentConfirmChoice.value === 'no' && matchedEstablishment.value?.id
        ? String(matchedEstablishment.value.id).trim()
        : '';

    savePhaseText.value = 'Enviando ocorrência...';
    const saveResult = await withTimeout(saveIncidentToFirebase({
      data: timestampIso,
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
      foto: serverImageWebp,
      foto2: serverImageWebp2 || undefined,
      ativo: !isPossibleCredential,
      motivo_denuncia: isPossibleCredential ? 'possível credencial a vista' : '',
      possivel_credencial: isPossibleCredential,
      cidade: finalCidade,
      estado: finalEstado,
      rua: finalRua,
      bairro: finalBairro,
      classificacao,
      verificacao,
      natureza: selectedNatureza.value,
      descricao: finalDescricao,
      possivel_duplicidade: possivelDuplicidade,
      duplicidade_de_id: duplicidadeDeId,
      rotulo_duplicidade: rotuloDuplicidade,
      motivo_duplicidade: motivoDuplicidade,
      estabelecimento_piso: confirmedEstablishmentFloor || undefined,
      estabelecimento_recusado_id: refusedEstablishmentId || undefined
    }), 30000, 'save');

    firstPhotoVehiclePlate.value = '';
    sessionPlateMemoryCache.clear();

    const newIncident = {
      id: saveResult.id,
      timestamp: timestampIso,
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
      geohash: saveResult.geohash,
      ativo: saveResult.ativo ?? !isPossibleCredential,
      motivo_denuncia: saveResult.motivo_denuncia ?? (isPossibleCredential ? 'possível credencial a vista' : ''),
      possivel_credencial: Boolean(saveResult.possivel_credencial ?? isPossibleCredential),
      natureza: selectedNatureza.value,
      descricao: saveResult.descricao ?? finalDescricao,
      rua: (!hasManualAddressEdit.value && !finalRua && saveResult.rua) ? saveResult.rua : finalRua,
      bairro: (!hasManualAddressEdit.value && !finalBairro && saveResult.bairro) ? saveResult.bairro : finalBairro,
      cidade: saveResult.cidade || finalCidade,
      estado: saveResult.estado || finalEstado,
      classificacao: saveResult.classificacao || classificacao,
      verificacao: saveResult.verificacao || verificacao,
      fotoUrl: saveResult.fotoUrl,
      fotoUrl2: saveResult.fotoUrl2 || '',
      fotosUrls:
        Array.isArray(saveResult.fotosUrls) && saveResult.fotosUrls.length > 0
          ? saveResult.fotosUrls
          : [saveResult.fotoUrl, saveResult.fotoUrl2].filter(Boolean),
      maskedImageUrl: saveResult.fotoUrl || serverImageWebp,
      possivel_duplicidade: Boolean(saveResult.possivel_duplicidade ?? possivelDuplicidade),
      duplicidade_de_id: saveResult.duplicidade_de_id || duplicidadeDeId,
      rotulo_duplicidade: saveResult.rotulo_duplicidade || rotuloDuplicidade,
      estabelecimento_id: saveResult.estabelecimento_id || '',
      estabelecimento_status: saveResult.estabelecimento_status || '',
      estabelecimento_notificada_em: saveResult.estabelecimento_notificada_em || '',
      estabelecimento_match_distancia_m: saveResult.estabelecimento_match_distancia_m,
      estabelecimento_piso: saveResult.estabelecimento_piso || '',
      description: [finalRua, finalBairro, [finalCidade, finalEstado].filter(Boolean).join(' - ')].filter(Boolean).join(' - ') || addressText.value || 'Ocorrência registrada via colaboração cidadã'
    };

    if (newIncident.rua) currentRua.value = newIncident.rua;
    if (newIncident.bairro) currentBairro.value = newIncident.bairro;
    if (newIncident.cidade) currentCidade.value = newIncident.cidade;
    if (newIncident.estado) currentEstado.value = newIncident.estado;

    if ((!addressText.value || addressText.value.startsWith('Lat:')) && newIncident.cidade) {
      newIncident.description = [newIncident.rua, newIncident.bairro, newIncident.cidade, newIncident.estado].filter(Boolean).join(' - ');
    }

    savedForCredentialReview.value = isPossibleCredential;
    lastCreatedIncident.value = {
      ...newIncident,
      localPreviewPhoto: processedImageWebp.value || serverImageWebp || newIncident.fotoUrl || newIncident.maskedImageUrl
    };
    createdShareFeedback.value = '';
    successAdStatus.value = '';
    if (currentSaveRun !== saveRunId) return;
    emit('incidentCreated', newIncident);
    clearDraftMeta();
    recordSavedOccurrence(validationAdUnit.value);

    step.value = 'success';
  } catch (err) {
    if (currentSaveRun !== saveRunId) return;
    console.error('Erro ao salvar no Firebase:', err);
    const isSaveTimeout = err instanceof Error && err.message.startsWith('TIMEOUT:');
    saveError.value = isSaveTimeout
      ? 'O envio demorou demais. Verifique sua conexão e tente salvar novamente.'
      : 'Não foi possível salvar a ocorrência no momento. Tente novamente ou verifique a conexão.';
  } finally {
    if (saveStallTimer) {
      clearTimeout(saveStallTimer);
      saveStallTimer = null;
    }
    if (currentSaveRun === saveRunId) {
      isSaving.value = false;
      canForceCancelSave.value = false;
    }
  }
};

const lastCreatedIncident = ref(null);
      const successDescription = computed(() => {
        const natureza = lastCreatedIncident.value?.natureza || selectedNatureza.value;
        const base = natureza === 'urbana'
          ? 'A ocorrência de mobilidade urbana foi salva e já está visível no mapa.'
          : 'A ocorrência de infração de trânsito foi salva e já está visível no mapa.';
        if (lastCreatedIncident.value?.estabelecimento_status === 'notificada') {
          return `${base} A administração do local também foi notificada.`;
        }
        return base;
      });
const isSharingCreatedIncident = ref(false);
const createdShareFeedback = ref('');
let createdShareTimer = null;

const handleShareCreatedIncident = async () => {
  if (isSharingCreatedIncident.value || !lastCreatedIncident.value) return;
  const inc = lastCreatedIncident.value;
  const photoSrc = inc.localPreviewPhoto || processedImageWebp.value || inc.fotoUrl || inc.maskedImageUrl || '';
  if (!photoSrc) return;

  isSharingCreatedIncident.value = true;
  createdShareFeedback.value = '';
  if (createdShareTimer) {
    clearTimeout(createdShareTimer);
    createdShareTimer = null;
  }
  try {
    let streetPart = (inc.rua || '').trim();
    const bairroPart = (inc.bairro || '').trim();
    if (bairroPart && streetPart && !streetPart.toLowerCase().includes(bairroPart.toLowerCase())) {
      streetPart = `${streetPart} - ${bairroPart}`;
    } else if (!streetPart && bairroPart) {
      streetPart = bairroPart;
    }
    const cityState = [inc.cidade, inc.estado].filter(Boolean).join(' - ');
    const locationText = [streetPart, cityState].filter(Boolean).join(' • ') || inc.description || 'Localização registrada no mapa';

    const file = await generateIncidentShareCardFile({
      photoSrc,
      isResolved: false,
      natureza: inc.natureza,
      verificacao: inc.verificacao,
      descricao: inc.descricao,
      cidade: inc.cidade,
      estado: inc.estado,
      locationText,
      latitude: Number(inc.latitude),
      longitude: Number(inc.longitude),
      timestamp: inc.timestamp
    }, 'image/jpeg');

    let feedback = '';
    const canShareFiles =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] });

    const shareToken = encodeIncidentShareToken(Number(inc.latitude), Number(inc.longitude), inc.timestamp);
    const shareOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://www.valepcd.com.br';
    const shareUrl = shareToken ? `${shareOrigin}/multei?p=${encodeURIComponent(shareToken)}` : `${shareOrigin}/multei`;

    if (canShareFiles) {
      try {
        await navigator.share({
          files: [file],
          title: 'Ocorrência no Multei',
          text: `Veja esta ocorrência registrada no Multei: ${shareUrl}`
        });
        feedback = 'Imagem compartilhada!';
      } catch (shareErr) {
        // Usuário fechou a folha de compartilhamento: não faz nada
        if (shareErr?.name === 'AbortError') return;
        // Outros erros (ex.: perda da ativação do usuário): baixa a imagem como alternativa
        downloadShareFile(file);
        feedback = 'Imagem baixada!';
      }
    } else {
      downloadShareFile(file);
      feedback = 'Imagem baixada!';
    }

    createdShareFeedback.value = feedback;
    createdShareTimer = setTimeout(() => {
      createdShareFeedback.value = '';
    }, 3200);
  } catch (err) {
    console.error('Erro ao compartilhar ocorrência criada:', err?.name || 'erro');
    createdShareFeedback.value = 'Não foi possível gerar a imagem';
    createdShareTimer = setTimeout(() => {
      createdShareFeedback.value = '';
    }, 3200);
  } finally {
    isSharingCreatedIncident.value = false;
  }
};

  const downloadShareFile = (file) => {
    if (typeof document === 'undefined' || !file) return;
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name || 'multei_ocorrencia.jpg';
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.75);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 9999;
  overscroll-behavior: contain;
}

.modal-card {
  position: relative;
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  border-radius: var(--radius-lg, 24px);
  padding: 1.5rem 1.75rem 1.75rem;
  max-width: 560px;
  width: 100%;
  max-height: 90vh;
  max-height: 90dvh;
  overflow-y: auto;
  overscroll-behavior: contain;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.35);
  border: 1px solid var(--mp-border, rgba(15, 23, 42, 0.12));
}

.modal-header {
  position: sticky;
  top: -1.5rem;
  z-index: 15;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  background: var(--mp-surface, #ffffff);
  margin: -1.5rem -1.75rem 1.15rem;
  padding: 1.15rem 1.35rem 0.9rem 1.75rem;
  border-bottom: 1px solid var(--mp-border, rgba(15, 23, 42, 0.08));
}

.modal-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--mp-text, #0f172a);
  margin: 0;
  line-height: 1.25;
}

.btn-close {
  background: transparent;
  border: 1px solid transparent;
  font-size: 1.2rem;
  cursor: pointer;
  color: var(--mp-text-muted, #475466);
  border-radius: 9999px;
  min-width: 44px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-close:hover {
  background: var(--mp-surface-subtle, #f1f5f9);
  color: var(--mp-text, #0f172a);
}

.step-desc {
  font-size: 1rem;
  color: var(--mp-text-muted, #475569);
  margin-bottom: 1.25rem;
  line-height: 1.55;
}

/* --- Etapa 0: Seleção de Categoria --- */
.category-options {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.btn-category {
  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
  min-height: 60px;
  padding: 1.1rem 1.25rem;
  border-radius: var(--radius-md, 16px);
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.18s ease, background-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
}

.btn-category.is-traffic:hover {
  border-color: var(--primary, #86007D);
  background: rgba(134, 0, 125, 0.04);
  transform: translateY(-2px);
  box-shadow: 0 8px 20px -6px rgba(134, 0, 125, 0.18);
}

.btn-category.is-urban:hover {
  border-color: #ca8a04;
  background: rgba(202, 138, 4, 0.05);
  transform: translateY(-2px);
  box-shadow: 0 8px 20px -6px rgba(202, 138, 4, 0.2);
}

.category-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  font-size: 1.6rem;
  flex-shrink: 0;
}

.btn-category.is-traffic .category-icon {
  background: rgba(134, 0, 125, 0.12);
}

.btn-category.is-urban .category-icon {
  background: rgba(202, 138, 4, 0.14);
}

.category-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex: 1;
}

.category-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--text, #0f172a);
}

.category-sub {
  font-size: 0.86rem;
  color: var(--text-muted, #475569);
  line-height: 1.4;
}

.category-arrow {
  font-size: 1.2rem;
  font-weight: 700;
  color: #94a3b8;
  transition: transform 0.2s ease, color 0.2s ease;
}

.btn-category.is-traffic:hover .category-arrow {
  color: var(--primary, #86007D);
  transform: translateX(3px);
}

.btn-category.is-urban:hover .category-arrow {
  color: #ca8a04;
  transform: translateX(3px);
}

.btn-back-step {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  background: transparent;
  border: none;
  padding: 0;
  margin-bottom: 1rem;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--primary, #86007D);
  cursor: pointer;
}

.btn-back-step:hover {
  text-decoration: underline;
}

.upload-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.btn-upload {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  font-family: inherit;
  padding: 1.75rem 1rem;
  border-radius: var(--radius-md, 16px);
  border: 2px dashed var(--primary, #86007D);
  background: rgba(134, 0, 125, 0.04);
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease, color 0.2s ease;
  color: var(--mp-text, #0f172a);
  text-align: center;
  min-height: 56px;
}

.btn-upload:hover {
  background: rgba(134, 0, 125, 0.08);
  border-color: var(--primary-hover, #a10096);
  transform: translateY(-2px);
}

.btn-icon {
  font-size: 2rem;
  margin-bottom: 0.5rem;
}

.btn-label {
  font-weight: 600;
  font-size: 0.95rem;
}

.hidden-file-input {
  display: none;
}

.privacy-note {
  font-size: 0.85rem;
  color: var(--text-muted, #475466);
  line-height: 1.5;
  background: #f8fafc;
  padding: 0.75rem 1rem;
  border-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.05);
}

/* --- Etapa 2: Análise da Imagem e Filtro de Privacidade Animado --- */
.step-analyzing {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 0 1rem 0;
  gap: 1.25rem;
  width: 100%;
}

.analyzing-preview-card {
  position: relative;
  width: 100%;
  max-width: 480px;
  height: 260px;
  border-radius: 18px;
  overflow: hidden;
  background: #0b0f19;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 16px 36px -10px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.1);
}

.analyzing-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  filter: blur(15px) brightness(0.92) contrast(1.05);
  transform: scale(1.08);
  transition: filter 0.3s ease;
}

.analyzing-preview-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

/* Estado calmo de análise e anonimização (sem laser/grade/HUD) */
.analyzing-calm-frame {
  position: relative;
  width: 100%;
  max-height: 280px;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid var(--mp-border, #e2e8f0);
  background: var(--mp-surface-subtle, #f1f5f9);
}

.analyzing-calm-frame img {
  display: block;
  width: 100%;
  max-height: 280px;
  object-fit: cover;
  filter: blur(4px) brightness(0.92);
  transform: scale(1.03);
}

.analyzing-status-ico {
  color: var(--mp-primary, #86007d);
  flex-shrink: 0;
}

/* Detalhes de status e progresso abaixo da foto */
.analyzing-details {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  max-width: 440px;
  text-align: center;
}

.analyzing-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
}

.pulse-radar-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--mp-primary, #86007d);
  box-shadow: 0 0 0 0 rgba(134, 0, 125, 0.45);
  animation: pulseDot 1.8s ease-out infinite;
  flex-shrink: 0;
}

.analyzing-text {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--mp-text, #0f172a);
  margin: 0;
}

.analyzing-progress-bar {
  width: 100%;
  height: 4px;
  background: var(--mp-border, #e2e8f0);
  border-radius: 9999px;
  overflow: hidden;
  position: relative;
  margin: 0.25rem 0;
}

.analyzing-progress-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 40%;
  background: var(--mp-primary, #86007d);
  border-radius: 9999px;
  animation: indeterminateBar 1.8s infinite ease-in-out;
}

.analyzing-sub {
  font-size: 0.875rem;
  color: var(--mp-text-muted, #475466);
  margin: 0;
}

@keyframes pulseDot {
  0% {
    box-shadow: 0 0 0 0 rgba(134, 0, 125, 0.45);
  }
  70% {
    box-shadow: 0 0 0 7px rgba(134, 0, 125, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(134, 0, 125, 0);
  }
}

@keyframes indeterminateBar {
  0% {
    left: -40%;
  }
  50% {
    left: 40%;
  }
  100% {
    left: 100%;
  }
}

.step-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 1.5rem 1rem;
}

.error-badge {
  font-size: 3rem;
  margin-bottom: 0.5rem;
}

.error-heading {
  font-size: 1.3rem;
  font-weight: 800;
  color: #dc2626;
  margin-bottom: 0.75rem;
}

.error-heading.is-api-error {
  color: #b45309;
}

.error-explanation {
  font-size: 1.05rem;
  color: var(--text, #334155);
  max-width: 420px;
  line-height: 1.6;
}

.preview-container {
  position: relative;
  width: 100%;
  border-radius: var(--radius-md, 16px);
  overflow: hidden;
  margin-bottom: 0.75rem;
  background: #000;
}

.preview-img {
  width: 100%;
  max-height: 280px;
  object-fit: contain;
  display: block;
}

.verification-photo-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  width: fit-content;
  max-width: 100%;
  padding: 0.32rem 0.78rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.25;
  color: #ffffff;
  background-color: var(--mp-primary, #86007d);
}

.verification-badge-icon {
  font-size: 0.95rem;
  line-height: 1;
}

.verification-badge-text {
  line-height: 1.1;
  letter-spacing: 0.01em;
}

.btn-switch-photo-corner {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.38rem 0.78rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 800;
  color: #ffffff;
  background: rgba(15, 23, 42, 0.85);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1.5px solid rgba(255, 255, 255, 0.45);
  min-height: 36px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  cursor: pointer;
  z-index: 6;
  transition: transform 0.15s ease, background-color 0.15s ease;
}

.btn-switch-photo-corner:hover {
  background: var(--primary, #86007D);
  transform: translateY(-1px);
}

.btn-switch-photo-corner:active {
  transform: scale(0.97);
}

.badge-blur {
  position: absolute;
  bottom: 12px;
  right: 12px;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  color: #ffffff;
  padding: 0.35rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
}

.second-photo-section {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin-bottom: 1.15rem;
}

.second-photo-add-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
}

.btn-add-second-photo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.55rem 1.05rem;
  border-radius: 9999px;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--primary, #86007D);
  background: rgba(134, 0, 125, 0.08);
  border: 1.5px dashed rgba(134, 0, 125, 0.45);
  min-height: 44px;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}

.btn-add-second-photo:hover:not(:disabled) {
  background: rgba(134, 0, 125, 0.15);
  border-color: var(--primary, #86007D);
  transform: translateY(-1px);
}

.btn-add-second-photo:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.second-photo-picker-inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.65rem 0.75rem;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.btn-second-picker {
  padding: 0.45rem 0.85rem;
  font-size: 0.84rem;
  border-radius: 9999px;
}

.btn-cancel-second-picker {
  background: transparent;
  border: none;
  color: #475569;
  font-size: 0.82rem;
  font-weight: 600;
  padding: 0.4rem 0.6rem;
  cursor: pointer;
  text-decoration: underline;
}

.second-photo-added-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.5rem 0.85rem;
  border-radius: 12px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
}

.second-photo-added-badge {
  font-size: 0.83rem;
  font-weight: 700;
  color: #166534;
}

.btn-remove-second-photo {
  background: transparent;
  border: 1px solid #fca5a5;
  color: #b91c1c;
  font-size: 0.8125rem;
  font-weight: 700;
  padding: 0.28rem 0.65rem;
  border-radius: 9999px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-remove-second-photo:hover {
  background: #fee2e2;
}

.rear-view-suggestion-alert {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
}

.rear-view-alert-icon {
  font-size: 1.15rem;
  line-height: 1.2;
  flex-shrink: 0;
}

.rear-view-alert-text {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.45;
  font-weight: 600;
  color: #1e40af;
}

.second-photo-error-alert {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.7rem 0.9rem;
  border-radius: 12px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.second-photo-error-icon {
  font-size: 1.1rem;
  line-height: 1.2;
  flex-shrink: 0;
}

.second-photo-error-body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  flex: 1;
}

.second-photo-error-text {
  margin: 0;
  font-size: 0.83rem;
  line-height: 1.45;
  font-weight: 600;
  color: #991b1b;
}

.btn-reanalyze-second-photo {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.38rem 0.85rem;
  border-radius: 9999px;
  border: 1px solid #dc2626;
  background: #ffffff;
  color: #b91c1c;
  font-size: 0.8125rem;
  font-weight: 700;
  min-height: 40px;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-reanalyze-second-photo:hover:not(:disabled) {
  background: #fee2e2;
}

.btn-reanalyze-second-photo:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.location-box {
  padding: 0.75rem 1rem 0.5rem;
  border-radius: 16px;
  margin-bottom: 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.location-header {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.loc-title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.25rem;
}

.source-badge {
  font-size: 0.8125rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  letter-spacing: 0.02em;
}

.source-badge.is-exif {
  background: #e0e7ff;
  color: #3730a3;
}

.source-badge.is-gps {
  background: #dcfce7;
  color: #166534;
}

.source-badge.is-manual {
  background: #fef3c7;
  color: #92400e;
}

.source-badge.is-fallback {
  background: #fee2e2;
  color: #991b1b;
}

.loc-icon {
  font-size: 1.5rem;
}

.loc-address {
  font-size: 0.98rem;
  font-weight: 600;
  color: var(--text, #0f172a);
  margin-top: 0.2rem;
  margin-bottom: 0.2rem;
  line-height: 1.4;
}

.loc-loading {
  display: inline-block;
  font-size: 0.85rem;
}

.loc-coords {
  font-size: 0.85rem;
  color: var(--text-muted, #475466);
}

.location-actions-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  padding-top: 0.6rem;
  border-top: 1px solid var(--border, rgba(0,0,0,0.08));
}

.btn-loc-action {
  background: transparent;
  font-weight: 600;
  padding: 0.45rem 0.9rem;
  border-radius: 9999px;
  cursor: pointer;
  min-height: 44px;
  font-size: 0.85rem;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.btn-refresh-gps {
  background: rgba(134, 0, 125, 0.08);
  color: var(--primary, #86007D);
  border: 1px solid rgba(134, 0, 125, 0.25);
}

.btn-refresh-gps:hover:not(:disabled) {
  background: rgba(134, 0, 125, 0.15);
}

.btn-refresh-gps:disabled {
  opacity: 0.6;
  cursor: wait;
}

.btn-adjust {
  background: transparent;
  color: var(--primary, #86007D);
  border: 1px solid var(--primary, #86007D);
}

.btn-adjust.is-active,
.btn-adjust:hover {
  background: var(--primary, #86007D);
  color: #fff;
}

.btn-edit-address {
  background: transparent;
  color: #1e293b;
  border: 1px solid #cbd5e1;
}

.btn-edit-address:hover {
  border-color: var(--primary, #86007D);
  color: var(--primary, #86007D);
  background: rgba(134, 0, 125, 0.05);
}

.btn-edit-address.is-active {
  background: var(--primary, #86007D);
  border-color: var(--primary, #86007D);
  color: #fff;
}

.edit-address-panel {
  margin-top: 0.35rem;
  padding: 0.9rem 1rem;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  animation: fadeIn 0.2s ease-out;
}

.edit-address-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 0.7rem;
}

.edit-field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.edit-field-neighborhood {
  grid-column: 1 / -1;
}

.edit-field-label {
  font-size: 0.8125rem;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.edit-field-input {
  width: 100%;
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  font-size: 1rem;
  font-family: inherit;
  min-height: 44px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  box-sizing: border-box;
}

.edit-field-input:focus {
  outline: 2px solid transparent;
  border-color: var(--mp-primary, #86007d);
  box-shadow: var(--mp-focus-ring, 0 0 0 3px rgba(134, 0, 125, 0.28));
}

.edit-field-input.is-invalid {
  border-color: #dc2626;
  background: #fef2f2;
}

.edit-address-status {
  margin: 0.65rem 0 0;
  font-size: 0.82rem;
  font-weight: 600;
  color: #475569;
}

.edit-address-error {
  margin-top: 0.65rem;
  padding: 0.6rem 0.8rem;
  border-radius: 8px;
  background: #fee2e2;
  border: 1px solid #fca5a5;
  color: #991b1b;
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.4;
}

@media (max-width: 480px) {
  .edit-address-grid {
    grid-template-columns: 1fr;
  }
}

.gps-msg {
  font-size: 0.82rem;
  font-weight: 500;
  color: #15803d;
  margin: 0;
  padding: 0.25rem 0;
}

.gps-msg.is-error {
  color: #dc2626;
}

.mini-map-container {
  margin-top: 0.5rem;
}

.mini-map-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
  flex-wrap: wrap;
}

.mini-map-hint {
  font-size: 0.8125rem;
  color: var(--text-muted, #475466);
  margin: 0;
  flex: 1;
}

.btn-finish-adjust {
  background: var(--primary, #86007D);
  color: #ffffff;
  border: none;
  font-weight: 700;
  font-size: 0.82rem;
  padding: 0.45rem 0.95rem;
  min-height: 40px;
  border-radius: 9999px;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.2s ease;
  white-space: nowrap;
}

.btn-finish-adjust:hover {
  background: var(--primary-hover, #a10096);
  transform: translateY(-1px);
}

.mini-map-frame {
  height: 280px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border, rgba(0,0,0,0.1));
}

.alert-error {
  padding: 0.75rem 1rem;
  border-radius: 10px;
  background: #fee2e2;
  color: #991b1b;
  font-size: 0.9rem;
  margin-top: 0.85rem;
  margin-bottom: 0.25rem;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.step-success {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 2rem 1rem;
}

.success-icon {
  font-size: 3.5rem;
  margin-bottom: 0.75rem;
}

.success-title {
  font-size: 1.4rem;
  font-weight: 800;
  color: #15803d;
  margin-bottom: 0.5rem;
}

.success-desc {
  font-size: 1rem;
  color: var(--text, #334155);
  max-width: 420px;
  line-height: 1.6;
}

.success-alert-signup {
  width: 100%;
  max-width: 420px;
}

.loc-city-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #f1f5f9;
  color: #334155;
  font-size: 0.85rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 6px;
  margin-top: 6px;
  border: 1px solid #cbd5e1;
  width: fit-content;
}

/* --- Cooldown Banner & Disabled Upload Buttons --- */





.btn-upload.is-disabled {
  opacity: 0.55;
  cursor: not-allowed;
  pointer-events: none;
  border-color: #cbd5e1;
  background: #f1f5f9;
  color: #94a3b8;
}

/* --- Alerta Destacado: Localização Obrigatória para Salvar --- */
.loc-required-alert {
  background: #fffbeb;
  border: 2px solid #f59e0b;
  border-radius: 14px;
  padding: 1rem 1.15rem;
  margin-top: 0.75rem;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.15);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  animation: fadeIn 0.3s ease-out;
}

.loc-alert-header {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.loc-alert-badge {
  font-size: 0.8125rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  background: #fef3c7;
  color: #92400e;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  width: fit-content;
}

.loc-alert-msg {
  font-size: 0.92rem;
  color: #78350f;
  line-height: 1.45;
  margin: 0;
}

.loc-prominent-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.btn-prominent {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.75rem 0.85rem;
  border-radius: 12px;
  border: 2px solid transparent;
  cursor: pointer;
  text-align: left;
  min-height: 48px;
  transition: transform 0.2s ease, border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
  background: var(--mp-surface, #ffffff);
}

.btn-prominent:hover {
  transform: translateY(-2px);
}

.btn-prominent-icon {
  font-size: 1.5rem;
  flex-shrink: 0;
}

.btn-prominent-text {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.btn-prominent-title {
  font-size: 0.9rem;
  font-weight: 800;
  line-height: 1.2;
}

.btn-prominent-sub {
  font-size: 0.8125rem;
  line-height: 1.3;
}

.btn-prominent-gps {
  border-color: rgba(134, 0, 125, 0.3);
  background: #fdf4fd;
  color: var(--primary, #86007D);
  box-shadow: 0 2px 8px rgba(134, 0, 125, 0.08);
}

.btn-prominent-gps:hover:not(:disabled) {
  background: #fae8fa;
  border-color: var(--primary, #86007D);
  box-shadow: 0 4px 12px rgba(134, 0, 125, 0.18);
}

.btn-prominent-gps:disabled {
  opacity: 0.65;
  cursor: wait;
}

.btn-prominent-gps .btn-prominent-title {
  color: var(--primary, #86007D);
}

.btn-prominent-gps .btn-prominent-sub {
  color: #701a75;
}

.btn-prominent-map {
  border-color: #cbd5e1;
  background: #f8fafc;
  color: #1e293b;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.btn-prominent-map:hover {
  background: #f1f5f9;
  border-color: #475466;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.btn-prominent-map.is-active {
  background: #1e293b;
  color: #ffffff;
  border-color: #0f172a;
}

.btn-prominent-map.is-active .btn-prominent-title {
  color: #ffffff;
}

.btn-prominent-map.is-active .btn-prominent-sub {
  color: #cbd5e1;
}

.btn-prominent-map .btn-prominent-sub {
  color: #475466;
}

.btn-save-incident.is-disabled-lock {
  background: #94a3b8 !important;
  border-color: #94a3b8 !important;
  cursor: not-allowed !important;
  opacity: 0.75;
}

.verification-photo-badge.is-urbana {
  background-color: var(--mp-urban-bg, #854d0e);
  color: var(--mp-urban-fg, #ffffff);
}

.verification-photo-badge.is-auto {
  background-color: #334155;
  color: #ffffff;
}

.urban-description-box {
  padding: 1rem 1.25rem;
  border-radius: 16px;
  margin-bottom: 1rem;
  text-align: left;
}

.urban-desc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.45rem;
}

.urban-desc-label {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--text, #0f172a);
}

.urban-desc-counter {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-muted, #475466);
}

.urban-desc-counter.is-limit {
  color: #dc2626;
  font-weight: 700;
}

.urban-desc-textarea {
  width: 100%;
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
  border-radius: 8px;
  padding: 0.65rem 0.8rem;
  font-family: inherit;
  font-size: 1rem;
  color: var(--mp-text, #0f172a);
  background: var(--mp-surface, #ffffff);
  resize: vertical;
  outline: 2px solid transparent;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  box-sizing: border-box;
  line-height: 1.45;
}

.urban-desc-textarea:focus {
  border-color: var(--mp-primary, #86007d);
  box-shadow: var(--mp-focus-ring, 0 0 0 3px rgba(134, 0, 125, 0.28));
}

.switch-natureza-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.82);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  z-index: 10020;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  animation: fadeIn 0.2s ease-out;
}

.switch-natureza-card {
  background: #ffffff;
  border-radius: 16px;
  max-width: 420px;
  width: 100%;
  padding: 1.5rem;
  text-align: center;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
  border: 1px solid #e2e8f0;
}

.switch-natureza-icon {
  font-size: 2.5rem;
  margin-bottom: 0.75rem;
  line-height: 1;
}

.switch-natureza-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.45;
  margin-bottom: 1.25rem;
}

.switch-natureza-actions {
  display: flex;
  justify-content: center;
  gap: 0.75rem;
}

.switch-natureza-actions .btn {
  min-width: 110px;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 540px) {
  .loc-prominent-actions {
    grid-template-columns: 1fr;
  }
}

/* Bloqueio de GPS Desativado durante Denúncia + Acordeon */
.step-gps-required {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  padding: 0.5rem 0 0.25rem;
}

.gps-required-hero {
  background: #fffbeb;
  border: 1.5px solid #d97706;
  border-radius: 16px;
  padding: 1.35rem 1.2rem;
  text-align: center;
}

.gps-required-icon {
  font-size: 2.3rem;
  line-height: 1;
  margin-bottom: 0.55rem;
}

.gps-required-title {
  margin: 0 0 0.45rem;
  font-size: 1.2rem;
  font-weight: 800;
  color: #78350f;
}

.gps-required-desc {
  margin: 0;
  font-size: 0.94rem;
  line-height: 1.55;
  color: #451a03;
}

.gps-required-error {
  background: #fef2f2;
  border: 1.5px solid #b91c1c;
  color: #7f1d1d;
  border-radius: 12px;
  padding: 0.75rem 0.95rem;
  font-size: 0.88rem;
  font-weight: 600;
  line-height: 1.45;
}

.btn-activate-gps-modal {
  width: 100%;
  padding: 0.95rem 1.25rem;
  border-radius: 9999px;
  font-size: 1rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  cursor: pointer;
}

.gps-why-accordion {
  background: #f8fafc;
  border: 1.5px solid #cbd5e1;
  border-radius: 14px;
  overflow: hidden;
  transition: border-color 0.2s ease;
}

.gps-why-accordion[open] {
  border-color: var(--primary, #86007D);
}

.gps-why-summary {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.95rem 1.1rem;
  font-size: 0.9rem;
  font-weight: 700;
  color: #0f172a;
  cursor: pointer;
  user-select: none;
}

.gps-why-summary::-webkit-details-marker {
  display: none;
}

.gps-why-summary:hover {
  background: #f1f5f9;
}

.gps-why-chevron {
  font-size: 1.05rem;
  color: #475569;
  transition: transform 0.2s ease;
  flex-shrink: 0;
}

.gps-why-accordion[open] .gps-why-chevron {
  transform: rotate(180deg);
  color: var(--primary, #86007D);
}

.gps-why-body {
  padding: 0 1.1rem 1.05rem 1.1rem;
  border-top: 1px solid #e2e8f0;
  padding-top: 0.85rem;
}

.gps-why-list {
  margin: 0;
  padding-left: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  color: #1e293b;
  font-size: 0.88rem;
  line-height: 1.5;
}

.credential-review-alert {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  background: #fffbeb;
  border: 1.5px solid #d97706;
  border-radius: 14px;
  padding: 0.9rem 1rem;
  margin-bottom: 1rem;
  color: #78350f;
}

.credential-alert-icon {
  font-size: 1.5rem;
  line-height: 1;
  flex-shrink: 0;
  margin-top: 0.1rem;
}

.credential-alert-content {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.credential-alert-title {
  font-size: 0.95rem;
  font-weight: 800;
  color: #78350f;
}

.credential-alert-desc {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.45;
  color: #451a03;
  font-weight: 500;
}

/* Espaço do banner reservado com tamanho FIXO desde o primeiro quadro:
   o carregamento (ou a ausência) do anúncio nunca desloca os botões abaixo. */
.success-ad-banner-slot {
  width: 100%;
  max-width: 320px;
  height: 50px;
  min-height: 50px;
  margin: 0.75rem auto 0.35rem;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 6px;
  background: #f8fafc;
  flex-shrink: 0;
}

.success-ad-banner-slot :deep(.manual-adsense-wrapper) {
  margin: 0;
}

@media (max-width: 460px) {
  .modal-backdrop {
    padding: 0.5rem;
  }

  .modal-card.is-step-success {
    padding: 1.5rem 0.65rem;
  }

  .modal-card.is-step-success .step-success {
    padding: 1.25rem 0.25rem 0.5rem;
  }
}

.success-actions-row {
  position: relative;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.btn-share-created {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  background: rgba(134, 0, 125, 0.1);
  color: var(--primary, #86007D);
  border: 2px solid var(--primary, #86007D);
  padding: 0.75rem 1.35rem;
  border-radius: 9999px;
  min-height: 44px;
  font-weight: 700;
  font-size: 0.96rem;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.btn-share-created:hover:not(:disabled) {
  background: var(--primary, #86007D);
  color: #ffffff;
}

.btn-share-created:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.share-icon-svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.created-share-tooltip-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.created-share-tooltip {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 60;
  white-space: nowrap;
  padding: 0.36rem 0.68rem;
  border-radius: 8px;
  font-size: 0.8125rem;
  font-weight: 700;
  background-color: #50004b;
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.22);
  pointer-events: none;
}

/* Texto apenas para leitores de tela */
.visually-hidden {
  position: absolute !important;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* --- Tipo de infração (opcional): grupo de chips de rádio abaixo da foto --- */
.verification-chip-group {
  border: none;
  margin: 0 0 1rem;
  padding: 0;
  min-width: 0;
}

.verification-chip-legend {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--text, #0f172a);
  margin-bottom: 0.5rem;
  padding: 0;
}

.verification-chip-optional {
  font-weight: 500;
  color: var(--text-muted, #475466);
}

.verification-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.verification-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.45rem 0.9rem;
  border-radius: 9999px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.verification-chip:hover {
  border-color: var(--primary, #86007D);
}

.verification-chip.is-selected {
  border-color: var(--primary, #86007D);
  background: var(--primary, #86007D);
  color: #ffffff;
}

.verification-chip:focus-within {
  outline: 3px solid rgba(134, 0, 125, 0.45);
  outline-offset: 2px;
}

.verification-chip-input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  margin: 0;
  pointer-events: none;
}

.verification-chip-icon {
  font-size: 1rem;
  line-height: 1;
}

.verification-chip-hint {
  margin: 0.5rem 0 0;
  font-size: 0.8125rem;
  color: var(--text-muted, #475466);
}

/* --- Local da ocorrência: divulgação progressiva das ações --- */
.btn-link-correct-location {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.5rem;
  padding: 0.25rem 0;
  background: transparent;
  border: none;
  color: var(--primary, #86007D);
  font-size: 0.9rem;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.btn-link-correct-location:hover {
  text-decoration-thickness: 2px;
}

/* --- Ações da pré-visualização: Recomeçar discreto + confirmação inline --- */
.preview-actions {
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-top: 1.35rem;
}

.btn-link-restart {
  background: transparent;
  border: none;
  padding: 0.5rem 0.25rem;
  color: var(--text-muted, #475466);
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.btn-link-restart:hover:not(:disabled) {
  color: #b91c1c;
}

.btn-link-restart:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.preview-actions .btn-save-incident {
  margin-left: auto;
  min-width: 190px;
  font-weight: 800;
  box-shadow: 0 6px 16px -6px rgba(134, 0, 125, 0.55);
}

.restart-confirm {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.75rem 1rem;
  border-radius: 12px;
  border: 1.5px solid #fca5a5;
  background: #fef2f2;
}

.restart-confirm-text {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: #7f1d1d;
}

.restart-confirm-actions {
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
}

.btn-discard {
  background: #b91c1c;
  border: 1.5px solid #b91c1c;
  color: #ffffff;
}

.btn-discard:hover {
  background: #991b1b;
  border-color: #991b1b;
}

.saving-note {
  margin: 0.75rem 0 0;
  font-size: 0.875rem;
  color: var(--text-muted, #475466);
  text-align: right;
}

/* --- Análise: botão de cancelar --- */
.btn-cancel-analysis {
  margin-top: 0.75rem;
}

.analyzing-status-live {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
}

/* --- Cabeçalho, stepper e novos controles acessíveis --- */
.modal-title-group {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
}

.modal-title-ico {
  color: var(--mp-primary, #86007d);
  flex-shrink: 0;
}

.wizard-stepper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  list-style: none;
  margin: 0 0 1.15rem;
  padding: 0;
}

.wizard-step {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.38rem;
  padding: 0.38rem 0.5rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--mp-text-muted, #475569);
  background: var(--mp-surface-subtle, #f1f5f9);
  border: 1px solid transparent;
}

.wizard-step-num {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 800;
  background: var(--mp-border-strong, #cbd5e1);
  color: var(--mp-text, #0f172a);
  flex-shrink: 0;
}

.wizard-step.is-active {
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.1));
  border-color: var(--mp-primary, #86007d);
  color: var(--mp-primary-ink, #6b0064);
}

.wizard-step.is-active .wizard-step-num {
  background: var(--mp-primary, #86007d);
  color: #ffffff;
}

.wizard-step.is-done {
  background: var(--mp-success-bg, #ecfdf5);
  color: var(--mp-success-fg, #065f46);
}

.wizard-step.is-done .wizard-step-num {
  background: var(--mp-success-fg, #065f46);
  color: #ffffff;
}

.civic-purpose-note {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  margin: 0.9rem 0 0;
  padding: 0.6rem 0.8rem;
  border-radius: 10px;
  background: var(--mp-surface-subtle, #f8fafc);
  border: 1px solid var(--mp-border, #e2e8f0);
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--mp-text-muted, #475569);
  text-align: left;
}

.gps-why-summary-text {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.btn-camera.is-primary-upload {
  background: var(--mp-primary, #86007d);
  border: 2px solid var(--mp-primary, #86007d);
  color: #ffffff;
  font-weight: 700;
}

.btn-camera.is-primary-upload:hover {
  background: var(--mp-primary-hover, #6d0066);
  border-color: var(--mp-primary-hover, #6d0066);
  color: #ffffff;
}

.btn-sublabel {
  display: block;
  font-size: 0.8125rem;
  font-weight: 500;
  opacity: 0.88;
  margin-top: 0.15rem;
}

.btn-gallery {
  background: var(--mp-surface-subtle, #f8fafc);
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
  color: var(--mp-text, #0f172a);
}

.step-ad-optin,
.step-ad-required {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.65rem;
  padding: 0.5rem 0;
}

.optin-icon-badge {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.1));
  color: var(--mp-primary, #86007d);
}

.optin-icon-badge.is-warn {
  background: var(--mp-warn-bg, #fef3c7);
  color: var(--mp-warn-fg, #92400e);
}

.optin-icon-badge.is-danger {
  background: var(--mp-danger-tint, #fee2e2);
  color: var(--mp-danger-ink, #991b1b);
}

.optin-eyebrow {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--mp-primary-ink, #6b0064);
}

.step-preview,
.preview-body-inner,
.step-category,
.step-upload {
  display: flex;
  flex-direction: column;
}

.restart-confirm-banner {
  margin-bottom: 1rem;
}

.preview-natureza-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.6rem;
  width: 100%;
  padding: 0.65rem 0.85rem;
  margin-bottom: 0.75rem;
  border-radius: 14px;
  border: 1px solid var(--mp-border, #e2e8f0);
  background: var(--mp-surface-subtle, #f8fafc);
}

.preview-natureza-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.28rem;
  min-width: 0;
}

.preview-natureza-label {
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.2;
  color: var(--mp-text-muted, #475569);
}

.btn-switch-natureza-inline {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 36px;
  padding: 0.35rem 0.75rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-border-strong, #cbd5e1);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  font-size: 0.8125rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-switch-natureza-inline:hover {
  background: var(--mp-surface-subtle, #f1f5f9);
  border-color: var(--mp-primary, #86007d);
}

.btn-zoom-preview {
  position: absolute;
  bottom: 12px;
  left: 12px;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 40px;
  padding: 0.4rem 0.85rem;
  border-radius: 9999px;
  border: 1.5px solid rgba(255, 255, 255, 0.55);
  background: rgba(15, 23, 42, 0.86);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  color: #ffffff;
  font-size: 0.8125rem;
  font-weight: 700;
  cursor: pointer;
  z-index: 6;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.btn-zoom-preview:hover {
  background: var(--mp-primary, #86007d);
  transform: translateY(-1px);
}

.privacy-summary-pill {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0.55rem 0 0.9rem;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  background: var(--mp-success-bg, #ecfdf5);
  border: 1px solid var(--mp-success-border, #a7f3d0);
  color: var(--mp-success-fg, #065f46);
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.4;
}

.second-photo-unavailable-note {
  margin: 0;
  padding: 0.6rem 0.8rem;
  border-radius: 10px;
  background: var(--mp-surface-subtle, #f8fafc);
  border: 1px solid var(--mp-border, #e2e8f0);
  color: var(--mp-text-muted, #475569);
  font-size: 0.82rem;
  line-height: 1.45;
}

.urban-desc-ai-hint {
  margin: 0.4rem 0 0;
  font-size: 0.8125rem;
  color: var(--mp-text-muted, #475569);
  line-height: 1.4;
}

.loc-text {
  color: var(--mp-text, #0f172a);
}

.edit-field-street {
  flex: 1 1 200px;
}

.edit-field-number {
  flex: 0 1 110px;
}

.edit-address-footer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.btn-cancel-address-edit {
  min-height: 44px;
  padding: 0.45rem 0.9rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-border-strong, #cbd5e1);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.saving-note-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.45rem;
}

.btn-cancel-save-stall {
  min-height: 40px;
  padding: 0.35rem 0.85rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-danger-border, #fca5a5);
  background: var(--mp-danger-tint, #fef2f2);
  color: var(--mp-danger-ink, #991b1b);
  font-size: 0.8125rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-register-another {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.7rem 1.25rem;
  border-radius: 9999px;
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  font-weight: 700;
  font-size: 0.94rem;
  cursor: pointer;
}

.btn-primary,
.btn-secondary {
  min-height: 44px;
}

.mb-4 {
  margin-bottom: 1rem;
}

.mt-4 {
  margin-top: 1rem;
}

/* Lightbox de conferência de privacidade */
.preview-lightbox-overlay {
  position: fixed;
  inset: 0;
  z-index: 10030;
  background: rgba(2, 6, 23, 0.94);
  display: flex;
  flex-direction: column;
  padding: max(0.75rem, env(safe-area-inset-top)) 0.75rem max(0.75rem, env(safe-area-inset-bottom));
}

.preview-lightbox-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-bottom: 0.65rem;
  color: #ffffff;
}

.preview-lightbox-label {
  font-size: 0.9rem;
  font-weight: 700;
  color: #f8fafc;
}

.preview-lightbox-close {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 44px;
  min-height: 44px;
  padding: 0.45rem 0.95rem;
  border-radius: 9999px;
  border: 1.5px solid rgba(255, 255, 255, 0.45);
  background: rgba(15, 23, 42, 0.85);
  color: #ffffff;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
}

.preview-lightbox-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
}

.preview-lightbox-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 10px;
}

/* Confirmação de estabelecimento parceiro + seletor de piso */
.establishment-confirm-box {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0;
  padding: 0.95rem 1rem;
  border-radius: 14px;
  border: 1px solid var(--mp-brand-border, #c06cb9);
  background: var(--mp-brand-tint, #fdf2fc);
  color: var(--mp-text, #0f172a);
  text-align: left;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.establishment-confirm-box.is-declined {
  border-color: var(--mp-border, #cbd5e1);
  background: var(--mp-surface-alt, #f8fafc);
}

.establishment-confirm-head {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
}

.establishment-confirm-ico {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--mp-surface, #ffffff);
  border: 1px solid var(--mp-brand-border, #c06cb9);
  color: var(--mp-brand-ink, #6d0066);
}

.establishment-confirm-box.is-declined .establishment-confirm-ico {
  border-color: var(--mp-border, #cbd5e1);
  color: var(--mp-text-muted, #475569);
}

.establishment-confirm-copy {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
  min-width: 0;
}

.establishment-confirm-question {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.38;
  color: var(--mp-text, #0f172a);
}

.establishment-confirm-question strong {
  font-weight: 800;
  color: var(--mp-brand-ink, #6d0066);
}

.establishment-confirm-box.is-declined .establishment-confirm-question strong {
  color: var(--mp-text, #0f172a);
}

.establishment-confirm-sub {
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.4;
  color: var(--mp-text-muted, #475569);
}

.establishment-confirm-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

.btn-establishment-choice {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.5rem 0.85rem;
  border-radius: 9999px;
  border: 1.5px solid var(--mp-border-strong, #64748b);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.btn-establishment-choice.is-yes:hover {
  border-color: var(--mp-brand, #86007d);
  color: var(--mp-brand-ink, #6d0066);
}

.btn-establishment-choice.is-yes.is-selected {
  background: var(--mp-brand, #86007d);
  border-color: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
}

.btn-establishment-choice.is-no:hover {
  background: var(--mp-surface-subtle, #e2e8f0);
}

.btn-establishment-choice.is-no.is-selected {
  background: var(--mp-surface-subtle, #e2e8f0);
  border-color: var(--mp-text, #0f172a);
  color: var(--mp-text, #0f172a);
}

.establishment-floor-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding-top: 0.65rem;
  border-top: 1px solid var(--mp-brand-border, #c06cb9);
}

.establishment-floor-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--mp-brand-ink, #6d0066);
}

.establishment-floor-select {
  width: 100%;
  min-height: 44px;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  border: 1.5px solid var(--mp-brand-border, #c06cb9);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  font-family: inherit;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
}

.establishment-floor-select:focus-visible {
  outline: 3px solid var(--mp-focus-ring, #86007d);
  outline-offset: 2px;
}

.establishment-floor-hint {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: var(--mp-text-muted, #475569);
}

.establishment-confirm-note {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--mp-brand-ink, #6d0066);
}

.establishment-confirm-note.is-neutral {
  color: var(--mp-text-muted, #475569);
  font-weight: 500;
}

[data-theme="dark"] .modal-card .location-box {
  padding: 0.9rem 1rem;
  margin-bottom: 0.85rem;
}

/* Ajustes para tema escuro herdado de [data-theme="dark"] (sem :global() para evitar truncamento no Vite 8 / LightningCSS) */
[data-theme="dark"] .modal-card .location-box,
[data-theme="dark"] .modal-card .urban-description-box,
[data-theme="dark"] .modal-card .verificacao-card,
[data-theme="dark"] .modal-card .edit-address-panel,
[data-theme="dark"] .modal-card .switch-natureza-card,
[data-theme="dark"] .modal-card .preview-natureza-row {
  background: var(--mp-surface-subtle, #1e293b);
  border-color: var(--mp-border, rgba(148, 163, 184, 0.25));
  color: var(--mp-text, #f8fafc);
}

[data-theme="dark"] .modal-card .preview-natureza-label {
  color: var(--mp-text-muted, #cbd5e1);
}

[data-theme="dark"] .modal-card .btn-switch-natureza-inline {
  background: var(--mp-surface, #0f172a);
  border-color: var(--mp-border-strong, #475569);
  color: var(--mp-text, #f8fafc);
}

[data-theme="dark"] .modal-card .btn-category-title,
[data-theme="dark"] .modal-card .verificacao-title,
[data-theme="dark"] .modal-card .edit-address-title {
  color: var(--mp-text, #f8fafc);
}

[data-theme="dark"] .modal-card .btn-category-desc,
[data-theme="dark"] .modal-card .edit-address-status {
  color: var(--mp-text-muted, #cbd5e1);
}

[data-theme="dark"] .modal-card .verificacao-chip {
  background: var(--mp-surface, #0f172a);
  border-color: var(--mp-border-strong, #475569);
  color: var(--mp-text, #f8fafc);
}

[data-theme="dark"] .modal-card .restart-confirm {
  background: #450a0a;
  border-color: #b91c1c;
}

[data-theme="dark"] .modal-card .restart-confirm-text {
  color: #fecaca;
}

@media (max-width: 640px) {
  .modal-backdrop {
    padding: 0.5rem;
  }

  .modal-card {
    padding: 1rem 1rem 1.25rem;
    border-radius: 18px;
  }

  .modal-header {
    top: -1rem;
    margin: -1rem -1rem 1rem;
    padding: 0.85rem 0.75rem 0.75rem 1rem;
  }

  .wizard-step {
    font-size: 0.76rem;
    padding: 0.35rem 0.35rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pulse-radar-dot,
  .analyzing-progress-fill,
  .switch-natureza-overlay {
    animation: none;
  }

  .analyzing-progress-fill {
    left: 0;
    width: 100%;
    opacity: 0.45;
  }

  .btn-category,
  .btn-upload,
  .btn-switch-photo-corner,
  .btn-zoom-preview,
  .btn-finish-adjust,
  .btn-prominent,
  .establishment-confirm-box,
  .btn-establishment-choice {
    transition: none;
  }

  .btn-category:hover,
  .btn-upload:hover,
  .btn-switch-photo-corner:hover,
  .btn-zoom-preview:hover,
  .btn-finish-adjust:hover,
  .btn-prominent:hover {
    transform: none;
  }
}
</style>
