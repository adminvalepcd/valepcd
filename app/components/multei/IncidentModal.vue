<template>
  <div
    class="modal-backdrop"
    @click="handleBackdropClick"
  >
    <div
      ref="modalCardRef"
      class="modal-card"
      :class="{ 'is-resolved-modal': isIncidentResolved }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="incident-modal-title"
      @click.stop
    >
      <div class="modal-card-body" :inert="hasActiveSubOverlay || undefined">
        <div class="modal-header">
          <div class="modal-header-title-group">
            <h2 id="incident-modal-title" class="modal-title">
              <template v-if="isIncidentResolved">
                <MulteiIcon name="check-circle" :size="20" class="title-ico is-resolved" />
                <span>Problema Urbano Corrigido</span>
              </template>
              <template v-else>
                <span>Detalhes da Ocorrência</span>
              </template>
            </h2>
          </div>
          <div class="modal-header-actions">
            <button
              type="button"
              class="btn-close"
              aria-label="Fechar detalhes da ocorrência"
              @click="emit('close')"
            >
              <MulteiIcon name="x" :size="20" />
            </button>
          </div>
        </div>

        <!-- Navegação compacta com salto numérico direto (sem lista suspensa) -->
        <nav
          v-if="totalPages > 1"
          class="incident-pagination-bar"
          aria-label="Paginação de ocorrências agrupadas neste ponto"
        >
          <div class="pagination-jump-row">
            <button
              type="button"
              class="btn-page-nav"
              :disabled="currentPageIndex === 0"
              aria-label="Ocorrência anterior"
              @click="prevPage"
            >
              <MulteiIcon name="arrow-left" :size="18" />
            </button>

            <div class="pagination-jump-control">
              <label for="incident-page-jump" class="sr-only">
                Número da ocorrência (de 1 até {{ totalPages }})
              </label>
              <input
                id="incident-page-jump"
                v-model="pageJumpInput"
                type="text"
                inputmode="numeric"
                pattern="[0-9]*"
                autocomplete="off"
                class="page-jump-input"
                :aria-label="`Ocorrência ${currentPageIndex + 1} de ${totalPages}. Digite um número para ir direto.`"
                @keydown.enter.prevent="commitPageJump"
                @change="commitPageJump"
                @blur="commitPageJump"
                @focus="selectPageJumpText"
              />
              <span class="pagination-total-label">de {{ totalPages }} neste ponto</span>
            </div>

            <button
              type="button"
              class="btn-page-nav"
              :disabled="currentPageIndex >= totalPages - 1"
              aria-label="Próxima ocorrência"
              @click="nextPage"
            >
              <MulteiIcon name="arrow-right" :size="18" />
            </button>
          </div>

          <p
            v-if="hasAnyDuplicateInGroup || isCurrentDuplicate"
            class="pagination-status-text"
            aria-live="polite"
          >
            <strong v-if="isCurrentDuplicate" class="tag-duplicate-rec">Possível duplicidade</strong>
            <strong v-else-if="currentPageIndex === 0" class="tag-primary-rec">Registro principal</strong>
            <span v-if="hasAnyDuplicateInGroup" class="pagination-valid-summary">
              {{ validGroupCount }} {{ validGroupCount === 1 ? 'principal' : 'principais' }} ·
              {{ duplicateGroupCount }} {{ duplicateGroupCount === 1 ? 'possível duplicidade' : 'possíveis duplicidades' }}
            </span>
          </p>
        </nav>

        <!-- MODO RESOLVIDO: Comparativo ANTES e DEPOIS -->
        <div v-if="isIncidentResolved" class="before-after-section">
          <div v-if="isUnderReportReview" class="image-report-review-placeholder">
            <span class="report-review-seal">
              <MulteiIcon name="flag" :size="18" />
              <span>Em revisão de denúncia</span>
            </span>
            <p class="report-review-placeholder-text">
              As fotos ficam ocultas até a análise da moderação.
            </p>
          </div>

          <div v-else class="before-after-grid">
            <!-- Coluna ANTES -->
            <div class="ba-card ba-card-before">
              <div class="ba-card-header ba-header-before">
                <span class="ba-tag">
                  <MulteiIcon name="alert-triangle" :size="14" />
                  <span>Antes · Ocorrência</span>
                </span>
              </div>

              <div class="ba-photo-stage">
                <button
                  v-if="currentPhoto"
                  type="button"
                  class="photo-zoom-trigger is-ba-trigger"
                  aria-label="Ampliar foto de antes da resolução"
                  @click="openExpandedPhoto(currentPhoto, 'Foto de antes: problema urbano registrado')"
                >
                  <img
                    :src="currentPhoto"
                    alt="Foto de antes: problema de mobilidade urbana registrado"
                    class="ba-photo-img"
                  />
                  <span class="photo-zoom-hint" aria-hidden="true">
                    <MulteiIcon name="zoom-in" :size="14" />
                    <span>Toque para ampliar</span>
                  </span>
                </button>
                <div v-else class="image-empty-placeholder">
                  <MulteiIcon name="camera" :size="18" />
                  <span>Foto original indisponível</span>
                </div>
              </div>

              <div class="ba-date-highlight ba-date-before">
                <span class="ba-date-label">
                  <MulteiIcon name="clock" :size="13" />
                  <span>Data da ocorrência</span>
                </span>
                <strong class="ba-date-value">{{ formattedDate || 'Não informada' }}</strong>
              </div>

              <p v-if="activeIncident.descricao" class="ba-desc-text">
                <strong>Relato inicial:</strong> {{ activeIncident.descricao }}
              </p>
            </div>

            <!-- Coluna DEPOIS -->
            <div class="ba-card ba-card-after">
              <div class="ba-card-header ba-header-after">
                <span class="ba-tag">
                  <MulteiIcon name="check-circle" :size="14" />
                  <span>Depois · Resolução</span>
                </span>
              </div>

              <div class="ba-photo-stage">
                <button
                  v-if="resolvedAfterPhoto"
                  type="button"
                  class="photo-zoom-trigger is-ba-trigger"
                  aria-label="Ampliar foto de depois da resolução"
                  @click="openExpandedPhoto(resolvedAfterPhoto, 'Foto de depois: problema urbano corrigido')"
                >
                  <img
                    :src="resolvedAfterPhoto"
                    alt="Foto de depois: problema de mobilidade urbana corrigido"
                    class="ba-photo-img"
                  />
                  <span class="photo-zoom-hint" aria-hidden="true">
                    <MulteiIcon name="zoom-in" :size="14" />
                    <span>Toque para ampliar</span>
                  </span>
                </button>
                <div v-else class="image-empty-placeholder">
                  <MulteiIcon name="camera" :size="18" />
                  <span>Foto da resolução indisponível</span>
                </div>
              </div>

              <div class="ba-date-highlight ba-date-after">
                <span class="ba-date-label">
                  <MulteiIcon name="check-circle" :size="13" />
                  <span>Data da resolução</span>
                </span>
                <strong class="ba-date-value">{{ formattedResolutionDate || 'Confirmada' }}</strong>
              </div>

              <p v-if="activeIncident.descricao_resolucao" class="ba-desc-text">
                <strong>Correção realizada:</strong> {{ activeIncident.descricao_resolucao }}
              </p>
            </div>
          </div>

          <p v-if="isUnderReportReview" class="privacy-note">
            Esta ocorrência foi reportada pela comunidade e está em revisão. Ela continua no mapa, mas as fotos ficam ocultas até a decisão da moderação.
          </p>
          <p v-else class="privacy-note">
            Áreas sensíveis (placas e rostos) foram ocultadas automaticamente por IA. Se seu rosto ou uma placa ficou visível, use o botão Reportar abaixo.
          </p>

          <div class="modal-info-list ba-location-box">
            <div class="info-row">
              <MulteiIcon name="map-pin" :size="20" class="info-icon" />
              <div class="info-content">
                <p class="info-label">Localização:</p>
                <p v-if="activeIncident.cidade" class="info-city">
                  {{ activeIncident.cidade }}{{ activeIncident.estado ? ` - ${activeIncident.estado}` : '' }}
                </p>
                <p class="info-address" :class="{ 'is-resolving': isResolving && !displayAddress }">
                  <template v-if="displayAddress">{{ displayAddress }}</template>
                  <template v-else-if="isResolving">Buscando endereço...</template>
                  <template v-else>Endereço aproximado marcado no mapa</template>
                </p>
                <p v-if="establishmentFloorLabel" class="info-floor-tag">
                  <MulteiIcon name="building" :size="14" />
                  <span>Piso / setor: <strong>{{ establishmentFloorLabel }}</strong></span>
                </p>
                <div v-if="copyableAddressText" class="address-actions-row">
                  <button
                    type="button"
                    class="btn-copy-address"
                    @click="handleCopyAddress"
                  >
                    <MulteiIcon :name="addressCopyStatus === 'copied' ? 'check' : 'copy'" :size="15" />
                    <span>{{ addressCopyStatus === 'copied' ? 'Endereço copiado' : 'Copiar endereço' }}</span>
                  </button>
                  <span class="sr-only" role="status" aria-live="polite">
                    {{ addressCopyAnnouncement }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- MODO PADRÃO (Ocorrência ainda não resolvida) -->
        <template v-else>
          <div class="modal-image-wrapper">
            <!-- Barra de metadados separada acima da foto (evita colisão entre selo e Foto 1/2) -->
            <div
              v-if="
                verificationBadge ||
                establishmentBadge ||
                (incidentPhotosList.length > 1 && !isUnderReportReview) ||
                isCurrentDuplicate
              "
              class="photo-meta-bar"
            >
              <span
                v-if="verificationBadge"
                class="verification-photo-badge"
                :class="`is-${verificationBadge.type}`"
              >
                <MulteiIcon :name="verificationBadge.icon" :size="14" />
                <span class="verification-badge-text">{{ verificationBadge.label }}</span>
              </span>

              <span
                v-if="establishmentBadge"
                class="establishment-public-badge"
                :class="`is-${establishmentBadge.tone}`"
              >
                <MulteiIcon :name="establishmentBadge.icon" :size="14" />
                <span>{{ establishmentBadge.label }}</span>
              </span>

              <span v-if="isCurrentDuplicate" class="photo-duplicity-chip">
                <MulteiIcon name="alert-triangle" :size="14" />
                <span>{{ activeIncident.rotulo_duplicidade || 'Possível duplicidade' }}</span>
              </span>

              <button
                v-if="incidentPhotosList.length > 1 && !isUnderReportReview"
                type="button"
                class="btn-switch-photo-bar"
                :aria-label="`Foto ${currentPhotoIndex + 1} de ${incidentPhotosList.length}: alternar foto`"
                @click="toggleIncidentPhoto"
              >
                <MulteiIcon name="camera" :size="14" />
                <span>Foto {{ currentPhotoIndex + 1 }}/{{ incidentPhotosList.length }}</span>
                <MulteiIcon name="arrows-swap" :size="14" />
              </button>
            </div>

            <!-- Faixa discreta e legível (substitui carimbo inclinado sobre a foto) -->
            <div
              v-if="isResolutionPending && !isUnderReportReview"
              class="resolution-pending-banner"
              role="status"
            >
              <MulteiIcon name="clock" :size="16" />
              <span>Resolução enviada pela comunidade — aguardando validação.</span>
            </div>

            <div
              class="photo-stage"
              :class="{ 'is-loading': isLoadingPhoto && !isUnderReportReview, 'is-under-report-review': isUnderReportReview }"
            >
              <div
                v-if="isUnderReportReview"
                class="image-report-review-placeholder"
              >
                <span class="report-review-seal">
                  <MulteiIcon name="flag" :size="18" />
                  <span>Em revisão de denúncia</span>
                </span>
                <p class="report-review-placeholder-text">
                  Foto oculta até a análise da moderação.
                </p>
              </div>

              <template v-else>
                <div
                  v-if="isLoadingPhoto"
                  class="image-loading-placeholder"
                  role="status"
                  aria-live="polite"
                >
                  <LoadingSpinner sr-label="" />
                  <span class="image-loading-text">Carregando foto...</span>
                </div>

                <button
                  v-if="currentPhoto && !hasPhotoLoadError"
                  type="button"
                  class="photo-zoom-trigger"
                  :class="{ 'is-hidden-while-loading': isLoadingPhoto }"
                  :disabled="isLoadingPhoto"
                  aria-label="Ampliar foto da ocorrência"
                  @click="openExpandedPhoto(currentPhoto, 'Foto da ocorrência em tamanho ampliado')"
                >
                  <img
                    ref="photoImgRef"
                    :src="currentPhoto"
                    alt="Foto da ocorrência com dados sensíveis ocultos"
                    class="incident-image"
                    @load="handlePhotoLoaded"
                    @error="handlePhotoError"
                  />
                  <span v-if="!isLoadingPhoto" class="photo-zoom-hint" aria-hidden="true">
                    <MulteiIcon name="zoom-in" :size="14" />
                    <span>Toque para ampliar</span>
                  </span>
                </button>

                <div v-else-if="!isLoadingPhoto" class="image-empty-placeholder">
                  <MulteiIcon name="camera" :size="18" />
                  <span>Foto da ocorrência indisponível</span>
                </div>
              </template>
            </div>

            <p v-if="isUnderReportReview" class="privacy-note">
              Esta ocorrência foi reportada pela comunidade e está em revisão. Ela continua no mapa, mas a foto fica oculta até a decisão da moderação.
            </p>
            <p v-else class="privacy-note">
              Áreas sensíveis (placas e rostos) foram ocultadas automaticamente por IA. Se seu rosto ou uma placa ficou visível, use o botão Reportar abaixo.
            </p>
          </div>

          <div class="modal-info-list">
            <!-- Bloco de parceria de estabelecimento (sempre genérico, sem nome comercial) -->
            <div
              v-if="establishmentState === 'atuou'"
              class="establishment-public-box is-acted"
              role="region"
              aria-label="Atuação registrada pela administração do local"
            >
              <div class="establishment-public-box-top">
                <span class="establishment-public-box-title">
                  <MulteiIcon name="shield-check" :size="16" />
                  <span>Atuação da administração</span>
                </span>
                <span v-if="formattedEstablishmentActedAt" class="establishment-public-box-date">
                  {{ formattedEstablishmentActedAt }}
                </span>
              </div>
              <p v-if="activeIncident.estabelecimento_nota" class="establishment-public-box-note">
                {{ activeIncident.estabelecimento_nota }}
              </p>
              <button
                v-if="activeIncident.estabelecimento_foto_url && !isUnderReportReview"
                type="button"
                class="establishment-public-photo-btn"
                aria-label="Ampliar foto registrada pela administração"
                @click="
                  openExpandedPhoto(
                    activeIncident.estabelecimento_foto_url,
                    'Foto da atuação registrada pela administração do local'
                  )
                "
              >
                <img
                  :src="activeIncident.estabelecimento_foto_url"
                  alt="Foto da atuação registrada pela administração do local"
                  class="establishment-public-photo-img"
                />
                <span>Ver foto da atuação</span>
              </button>
            </div>

            <div
              v-else-if="establishmentState === 'notificada'"
              class="establishment-public-box is-notified"
              role="status"
            >
              <MulteiIcon name="bell" :size="16" />
              <span>
                A administração do local foi notificada e pode verificar a situação até <strong>23:59 de hoje</strong>.
              </span>
            </div>

            <div
              v-else-if="establishmentState === 'sem_atuacao'"
              class="establishment-public-box is-expired"
              role="status"
            >
              <MulteiIcon name="clock" :size="16" />
              <span>
                A administração do local foi notificada no dia da ocorrência, mas não registrou atuação dentro do prazo do dia.
              </span>
            </div>

            <div v-if="activeIncident.descricao" class="info-row">
              <MulteiIcon name="file-text" :size="20" class="info-icon" />
              <div class="info-content">
                <p class="info-label">Breve descrição:</p>
                <p class="info-val">{{ activeIncident.descricao }}</p>
              </div>
            </div>

            <div class="info-row">
              <MulteiIcon name="clock" :size="20" class="info-icon" />
              <div class="info-content">
                <p class="info-label">Data e hora:</p>
                <p class="info-val">{{ formattedDate }}</p>
              </div>
            </div>

            <div class="info-row">
              <MulteiIcon name="map-pin" :size="20" class="info-icon" />
              <div class="info-content">
                <p class="info-label">Localização:</p>
                <p v-if="activeIncident.cidade" class="info-city">
                  {{ activeIncident.cidade }}{{ activeIncident.estado ? ` - ${activeIncident.estado}` : '' }}
                </p>
                <p class="info-address" :class="{ 'is-resolving': isResolving && !displayAddress }">
                  <template v-if="displayAddress">{{ displayAddress }}</template>
                  <template v-else-if="isResolving">Buscando endereço...</template>
                  <template v-else>Endereço aproximado marcado no mapa</template>
                </p>
                <p v-if="establishmentFloorLabel" class="info-floor-tag">
                  <MulteiIcon name="building" :size="14" />
                  <span>Piso / setor: <strong>{{ establishmentFloorLabel }}</strong></span>
                </p>
                <div v-if="copyableAddressText" class="address-actions-row">
                  <button
                    type="button"
                    class="btn-copy-address"
                    @click="handleCopyAddress"
                  >
                    <MulteiIcon :name="addressCopyStatus === 'copied' ? 'check' : 'copy'" :size="15" />
                    <span>{{ addressCopyStatus === 'copied' ? 'Endereço copiado' : 'Copiar endereço' }}</span>
                  </button>
                  <span class="sr-only" role="status" aria-live="polite">
                    {{ addressCopyAnnouncement }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- "Me avise quando resolver" (somente Mobilidade urbana ativa, visível e fora de revisão) -->
        <div v-if="canOfferResolutionAlert" class="resolution-alert-slot">
          <MulteiResolutionAlertSignup :key="activeIncident.id" :ocorrencia-id="activeIncident.id" />
        </div>

        <div class="modal-footer" :class="{ 'is-resolved-footer': isIncidentResolved }">
          <div class="modal-footer-actions">
            <button
              v-if="!isUnderReportReview"
              type="button"
              class="btn-report"
              @click="handleOpenReport"
            >
              <MulteiIcon name="flag" :size="16" />
              <span>Reportar Ocorrência</span>
            </button>

            <div class="share-btn-tooltip-wrap">
              <button
                type="button"
                class="btn-share-incident"
                :disabled="!canShareIncident"
                @click="handleShareIncident"
              >
                <MulteiIcon name="share" :size="16" />
                <span>{{ isSharingIncident ? 'Gerando imagem...' : 'Compartilhar' }}</span>
              </button>
              <span
                class="share-action-tooltip"
                :class="{
                  'is-active': Boolean(shareFeedbackMessage),
                  'is-success': shareTooltipState === 'downloaded' || shareTooltipState === 'shared',
                  'is-error': shareTooltipState === 'error'
                }"
                role="status"
                aria-live="polite"
              >
                {{ shareFeedbackMessage }}
              </span>
            </div>

            <button
              v-if="!isIncidentResolved && !isUnderReportReview && activeIncident.natureza === 'urbana' && !isResolutionPending"
              type="button"
              class="btn btn-primary btn-resolved"
              @click="handleOpenResolve"
            >
              <MulteiIcon name="check-circle" :size="16" />
              <span>Marcar como resolvido</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Lightbox acessível fora do container :inert -->
      <div
        v-if="isPhotoExpanded && expandedPhotoUrl && !isUnderReportReview"
        class="photo-expanded-overlay preview-lightbox-overlay"
        role="dialog"
        aria-modal="true"
        :aria-label="expandedPhotoLabel || 'Foto ampliada'"
        @click.self="closeExpandedPhoto"
      >
        <div class="photo-expanded-bar">
          <div class="photo-expanded-meta">
            <span class="photo-expanded-title">{{ expandedPhotoLabel || 'Foto ampliada' }}</span>
            <span v-if="isResolutionPending && !isIncidentResolved" class="photo-expanded-pending-pill">
              Em revisão de resolução
            </span>
          </div>
          <div class="photo-expanded-controls">
            <button
              v-if="incidentPhotosList.length > 1 && !isIncidentResolved"
              type="button"
              class="btn-lightbox-action"
              :aria-label="`Foto ${currentPhotoIndex + 1} de ${incidentPhotosList.length}: alternar foto`"
              @click.stop="toggleIncidentPhoto"
            >
              <MulteiIcon name="camera" :size="16" />
              <span>Foto {{ currentPhotoIndex + 1 }}/{{ incidentPhotosList.length }}</span>
              <MulteiIcon name="arrows-swap" :size="16" />
            </button>
            <button
              type="button"
              class="btn-lightbox-close"
              data-modal-initial-focus
              aria-label="Fechar foto ampliada"
              @click.stop="closeExpandedPhoto"
            >
              <MulteiIcon name="x" :size="18" />
              <span>Fechar</span>
            </button>
          </div>
        </div>

        <div class="photo-expanded-stage" @click.self="closeExpandedPhoto">
          <img
            :src="expandedPhotoUrl"
            :alt="expandedPhotoLabel || 'Foto em tamanho ampliado'"
            class="photo-expanded-img"
          />
        </div>
      </div>

      <!-- Câmera ao vivo para foto de Problema Resolvido -->
      <MulteiCameraCapture
        v-if="showResolveCamera"
        :show-gallery="true"
        :show-type-hint="false"
        hint-text="Mostre que o problema de mobilidade urbana foi corrigido. Mantenha-se em local seguro."
        @photo-taken="handleResolvePhotoTaken"
        @open-gallery="handleOpenResolveGalleryFromCamera"
        @cancel="showResolveCamera = false"
      />

      <!-- Diálogo de Problema Resolvido (Mobilidade Urbana) -->
      <div v-if="isResolveModalOpen" class="report-overlay resolve-overlay" @click.stop>
        <div
          class="report-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolve-dialog-title"
        >
          <div class="report-header">
            <h3 id="resolve-dialog-title" class="resolve-title">Informar Problema Resolvido</h3>
            <button
              type="button"
              class="btn-close"
              aria-label="Fechar formulário de resolução"
              :disabled="isSubmittingResolve || isProcessingResolvePhoto"
              @click="handleCancelResolve"
            >
              <MulteiIcon name="x" :size="20" />
            </button>
          </div>

          <div v-if="resolveSuccess" class="report-success-state" role="status">
            <span class="report-success-icon" aria-hidden="true">
              <MulteiIcon name="check-circle" :size="44" />
            </span>
            <h4 class="report-success-title">Registro enviado!</h4>
            <p class="report-success-desc">
              A foto e a descrição foram registradas para análise e atualização da ocorrência.
            </p>
            <button
              type="button"
              class="btn btn-secondary report-success-close"
              data-modal-initial-focus
              @click="handleCancelResolve"
            >
              Voltar à ocorrência
            </button>
          </div>

          <form v-else class="report-form" novalidate @submit.prevent="handleSubmitResolve">
            <p class="report-hint">
              Envie uma foto atualizada do local e uma breve descrição demonstrando que o problema de mobilidade urbana foi solucionado.
            </p>

            <!-- Seleção / Preview da Foto de Resolução -->
            <div class="resolve-photo-section">
              <div
                v-if="isProcessingResolvePhoto"
                class="resolve-photo-loading"
                role="status"
                aria-live="polite"
              >
                <LoadingSpinner sr-label="" />
                <span>Verificando e ocultando placas e rostos na foto...</span>
              </div>

              <div v-else-if="resolvedPhotoWebp" class="resolve-photo-preview-wrap">
                <img
                  :src="resolvedPhotoWebp"
                  alt="Foto do problema resolvido com proteção de privacidade aplicada"
                  class="resolve-photo-preview"
                />
                <button
                  type="button"
                  class="btn-change-resolve-photo"
                  :disabled="isSubmittingResolve"
                  @click="handleClearResolvePhoto"
                >
                  <MulteiIcon name="refresh" :size="14" />
                  <span>Trocar foto</span>
                </button>
              </div>

              <div v-else class="resolve-upload-buttons">
                <button
                  type="button"
                  class="btn-resolve-upload is-primary-resolve"
                  @click="showResolveCamera = true"
                >
                  <MulteiIcon name="camera" :size="18" />
                  <span>Tirar foto</span>
                </button>
                <button
                  type="button"
                  class="btn-resolve-upload"
                  @click="resolveGalleryInputRef?.click()"
                >
                  <MulteiIcon name="image" :size="18" />
                  <span>Galeria</span>
                </button>
                <input
                  ref="resolveGalleryInputRef"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  class="hidden-file-input"
                  tabindex="-1"
                  aria-hidden="true"
                  @change="handleResolveFileSelected"
                />
              </div>
            </div>

            <!-- Breve Descrição -->
            <div class="resolve-desc-field">
              <div class="resolve-desc-header">
                <label for="resolve-desc-textarea" class="resolve-desc-label">Breve descrição:</label>
                <span
                  class="resolve-desc-counter"
                  :class="{
                    'is-ready': resolveDescTrimmedLen >= RESOLVE_DESC_MIN_LENGTH,
                    'is-limit': resolveDescription.length >= RESOLVE_DESC_MAX_LENGTH
                  }"
                >
                  <template v-if="resolveDescTrimmedLen < RESOLVE_DESC_MIN_LENGTH">
                    {{ resolveDescTrimmedLen }} / {{ RESOLVE_DESC_MIN_LENGTH }} mín.
                  </template>
                  <template v-else>
                    {{ resolveDescTrimmedLen }} / {{ RESOLVE_DESC_MAX_LENGTH }}
                  </template>
                </span>
              </div>
              <textarea
                id="resolve-desc-textarea"
                ref="resolveTextareaRef"
                v-model="resolveDescription"
                :minlength="RESOLVE_DESC_MIN_LENGTH"
                :maxlength="RESOLVE_DESC_MAX_LENGTH"
                class="resolve-textarea"
                rows="3"
                required
                aria-required="true"
                :aria-invalid="isResolveDescInvalid ? 'true' : 'false'"
                aria-describedby="resolve-desc-hint resolve-error-msg"
                placeholder="Ex.: A prefeitura realizou o reparo da calçada e desobstruiu a passagem de pedestres."
                :disabled="isSubmittingResolve || isProcessingResolvePhoto"
              ></textarea>
              <p id="resolve-desc-hint" class="report-details-hint">
                Mínimo de {{ RESOLVE_DESC_MIN_LENGTH }} caracteres. Não inclua dados pessoais.
              </p>
            </div>

            <div v-if="resolveError" id="resolve-error-msg" class="resolve-error-box" role="alert">
              <p class="report-error-msg">{{ resolveError }}</p>
              <button
                v-if="resolvePhotoRetryable && lastResolvePhotoFile && !isProcessingResolvePhoto"
                type="button"
                class="btn-retry-resolve-photo"
                @click="handleRetryResolvePhoto"
              >
                <MulteiIcon name="refresh" :size="14" />
                <span>Tentar novamente</span>
              </button>
              <button
                v-if="resolveAlreadyInValidation"
                type="button"
                class="btn-retry-resolve-photo"
                @click="handleCancelResolve"
              >
                <span>Voltar à ocorrência</span>
              </button>
            </div>

            <div class="report-actions">
              <button
                type="button"
                class="btn btn-secondary"
                :disabled="isSubmittingResolve || isProcessingResolvePhoto"
                @click="handleCancelResolve"
              >
                Cancelar
              </button>
              <button
                type="submit"
                class="btn btn-success"
                :disabled="isSubmittingResolve || isProcessingResolvePhoto || resolveAlreadyInValidation"
              >
                <span>{{ isSubmittingResolve ? 'Enviando...' : 'Confirmar resolução' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Diálogo de Reportar Ocorrência -->
      <div v-if="isReportModalOpen" class="report-overlay" @click.stop>
        <div
          class="report-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-dialog-title"
        >
          <div class="report-header">
            <h3 id="report-dialog-title" class="report-title">Reportar Ocorrência</h3>
            <button
              type="button"
              class="btn-close"
              aria-label="Fechar formulário de reporte"
              :disabled="isSubmittingReport"
              @click="handleCancelReport"
            >
              <MulteiIcon name="x" :size="20" />
            </button>
          </div>

          <div v-if="reportSuccess" class="report-success-state" role="status">
            <span class="report-success-icon" aria-hidden="true">
              <MulteiIcon name="check-circle" :size="44" />
            </span>
            <h4 class="report-success-title">
              {{ reportWasFlagged ? 'Ocorrência enviada para revisão!' : 'Reporte registrado!' }}
            </h4>
            <p class="report-success-desc">
              <template v-if="reportWasFlagged">
                A ocorrência foi enviada para revisão e a foto ficará oculta até a análise da moderação.
              </template>
              <template v-else-if="lastReportWasAddress">
                Obrigado! A moderação vai conferir e corrigir o endereço desta ocorrência.
              </template>
              <template v-else>
                Obrigado! Seu reporte foi registrado e será considerado pela moderação.
              </template>
            </p>
            <button
              type="button"
              class="btn btn-secondary report-success-close"
              data-modal-initial-focus
              @click="handleCancelReport"
            >
              Fechar
            </button>
          </div>

          <form v-else class="report-form" novalidate @submit.prevent="handleSubmitReport">
            <p v-if="isAddressReportSelected" class="report-hint">
              A foto continua visível no mapa. A moderação confere e corrige o endereço.
            </p>
            <p v-else class="report-hint">
              Ao enviar, a ocorrência continua no mapa, mas a foto fica oculta até a análise da moderação.
            </p>

            <fieldset class="report-reason-fieldset" :disabled="isSubmittingReport">
              <legend class="report-reason-legend">Qual é o problema?</legend>
              <div class="report-reason-options">
                <label
                  v-for="option in reportReasonOptions"
                  :key="option.code"
                  class="report-reason-option"
                  :class="{ 'is-selected': reportReasonCode === option.code }"
                >
                  <input
                    v-model="reportReasonCode"
                    type="radio"
                    name="report-reason"
                    :value="option.code"
                    class="report-reason-radio"
                  />
                  <span>{{ option.label }}</span>
                </label>
              </div>
            </fieldset>

            <div class="report-details-field">
              <div class="resolve-desc-header">
                <label for="report-details-textarea" class="resolve-desc-label">
                  {{ isReportDetailsRequired ? 'Descreva o motivo (obrigatório)' : 'Detalhes (opcional)' }}
                </label>
                <span class="resolve-desc-counter" aria-hidden="true">
                  {{ reportDetails.length }}/{{ REPORT_DETAILS_MAX_LENGTH }}
                </span>
              </div>
              <textarea
                id="report-details-textarea"
                v-model="reportDetails"
                class="report-textarea"
                rows="3"
                :maxlength="REPORT_DETAILS_MAX_LENGTH"
                :required="isReportDetailsRequired"
                :aria-required="isReportDetailsRequired ? 'true' : 'false'"
                :aria-invalid="reportError && isReportDetailsRequired ? 'true' : 'false'"
                aria-describedby="report-details-hint"
                :placeholder="isAddressReportSelected ? 'Ex.: o endereço correto é Rua das Flores, Centro.' : 'Ex.: a foto não corresponde ao endereço informado.'"
                :disabled="isSubmittingReport"
              ></textarea>
              <p id="report-details-hint" class="report-details-hint">
                {{
                  isReportDetailsRequired
                    ? 'Mínimo de 10 caracteres. Não inclua dados pessoais.'
                    : 'Não inclua dados pessoais.'
                }}
              </p>
            </div>

            <p v-if="reportError" class="report-error-msg" role="alert">{{ reportError }}</p>

            <div class="report-actions">
              <button
                type="button"
                class="btn btn-secondary"
                :disabled="isSubmittingReport"
                @click="handleCancelReport"
              >
                Cancelar
              </button>
              <button
                type="submit"
                class="btn btn-danger"
                :disabled="isSubmittingReport"
              >
                <span>{{ isSubmittingReport ? 'Enviando...' : 'Enviar para revisão' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { getAddressFromCoords } from '../../services/geoService';
import {
  reportIncidentInFirebase,
  submitUrbanResolutionToFirebase,
  normalizeVerificacao,
  getCachedIncidentImageUrl,
  buildReportReason,
  stripPhotosFromFlaggedIncident,
  isIncidentUnderReportReview,
  REPORT_REASON_PRESETS,
  REPORT_DETAILS_MAX_LENGTH
} from '../../services/firebaseService';
import { initializeGeminiClient, analyzeIncidentImage } from '../../services/geminiRemote';
import {
  prepareImageForGemini,
  blurSensitiveContentAndCompress,
  resizeImageForServer,
  generateIncidentShareCardFile,
  downloadGeneratedCardFile,
  encodeIncidentShareToken
} from '../../services/imageProcessor';
import {
  recordCompletedAiValidation,
  resolveValidationAdUnit
} from '../../utils/multeiRewardedGate';
import {
  resolveEstablishmentPublicState,
  getEstablishmentBadgeMeta
} from '../../utils/multeiEstablishments';
import { useModalAccessibility } from '../../composables/useModalAccessibility';
import LoadingSpinner from './LoadingSpinner.vue';
import MulteiIcon from './MulteiIcon.vue';

const RESOLVE_DESC_MIN_LENGTH = 10;
const RESOLVE_DESC_MAX_LENGTH = 300;
const RESOLVED_ALLOWED_REASON_CODES = new Set([
  'rosto_placa',
  'sem_problema',
  'endereco_incorreto',
  'local_errado',
  'duplicada',
  'outro'
]);

const props = defineProps({
  incident: {
    type: Object,
    required: true
  },
  appsScriptUrl: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['close', 'incidentReported', 'incidentUpdated']);

const modalCardRef = ref(null);
const resolveGalleryInputRef = ref(null);
const resolveTextareaRef = ref(null);
const photoImgRef = ref(null);
const config = useRuntimeConfig();
// Análise por IA feita no servidor (/api/multei/ia): a chave do Gemini não fica no navegador
const geminiClient = initializeGeminiClient();

const currentPageIndex = ref(Number(props.incident?.initialPageIndex) || 0);
const pageJumpInput = ref(String((Number(props.incident?.initialPageIndex) || 0) + 1));

const groupItems = computed(() => {
  if (Array.isArray(props.incident?.groupItems) && props.incident.groupItems.length > 0) {
    return [...props.incident.groupItems].sort((a, b) => {
      const timeA = new Date(a?.timestamp).getTime() || 0;
      const timeB = new Date(b?.timestamp).getTime() || 0;
      return timeB - timeA;
    });
  }
  return props.incident ? [props.incident] : [];
});

const totalPages = computed(() => groupItems.value.length);

const activeIncident = computed(() => {
  const list = groupItems.value;
  const idx = Math.min(Math.max(0, currentPageIndex.value), Math.max(0, list.length - 1));
  return list[idx] || props.incident;
});

const isCurrentDuplicate = computed(() => Boolean(activeIncident.value?.possivel_duplicidade));

const duplicateGroupCount = computed(
  () => groupItems.value.filter((item) => Boolean(item?.possivel_duplicidade)).length
);

const validGroupCount = computed(() => Math.max(0, totalPages.value - duplicateGroupCount.value));

const hasAnyDuplicateInGroup = computed(() => duplicateGroupCount.value > 0);

const syncPageJumpInput = () => {
  pageJumpInput.value = String(currentPageIndex.value + 1);
};

const selectPageJumpText = (event) => {
  event?.target?.select?.();
};

const commitPageJump = () => {
  const digitsOnly = String(pageJumpInput.value || '').replace(/[^\d]/g, '');
  if (!digitsOnly || totalPages.value <= 1) {
    syncPageJumpInput();
    return;
  }
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(parsed)) {
    syncPageJumpInput();
    return;
  }
  const clampedPage = Math.min(Math.max(1, parsed), totalPages.value);
  currentPageIndex.value = clampedPage - 1;
  pageJumpInput.value = String(clampedPage);
};

const prevPage = () => {
  if (currentPageIndex.value > 0) {
    currentPageIndex.value -= 1;
  }
};

const nextPage = () => {
  if (currentPageIndex.value < totalPages.value - 1) {
    currentPageIndex.value += 1;
  }
};

const currentPhotoIndex = ref(0);

const incidentPhotosList = computed(() => {
  const inc = activeIncident.value;
  if (!inc) return [];
  if (Array.isArray(inc.fotosUrls) && inc.fotosUrls.length > 0) {
    return inc.fotosUrls.filter(Boolean);
  }
  const primary = inc.fotoUrl || inc.maskedImageUrl || '';
  const secondary = inc.fotoUrl2 || '';
  return [primary, secondary].filter(Boolean);
});

const currentPhoto = ref(activeIncident.value?.fotoUrl || activeIncident.value?.maskedImageUrl || '');
const resolvedAfterPhoto = ref(activeIncident.value?.foto_resolucao || '');
const isLoadingPhoto = ref(Boolean(currentPhoto.value));
const hasPhotoLoadError = ref(false);
const isPhotoExpanded = ref(false);
const expandedPhotoUrl = ref('');
const expandedPhotoLabel = ref('');
const addressText = ref('');
const isResolving = ref(false);
let latestPhotoRequestId = 0;
let latestAddressRequestId = 0;

const isIncidentResolved = computed(() =>
  Boolean(
    activeIncident.value?.resolvido === true ||
      String(activeIncident.value?.resolvido).toLowerCase() === 'true' ||
      String(activeIncident.value?.status_resolucao || '').toLowerCase() === 'resolvido' ||
      (activeIncident.value?.foto_resolucao &&
        String(activeIncident.value?.status_resolucao || '').toLowerCase() !== 'em_validacao')
  )
);

// IDs reportados ou marcados como resolução pendente nesta sessão (sem mutar props)
const locallyFlaggedIds = ref([]);
const locallyPendingResolveIds = ref([]);

const isUnderReportReview = computed(() => {
  const inc = activeIncident.value;
  if (!inc) return false;
  return isIncidentUnderReportReview(inc) || (Boolean(inc.id) && locallyFlaggedIds.value.includes(inc.id));
});

// "Me avise quando resolver": Mobilidade urbana ativa, ainda não resolvida e fora de revisão de denúncia
const canOfferResolutionAlert = computed(() => {
  const inc = activeIncident.value;
  if (!inc?.id || inc.natureza !== 'urbana' || isIncidentResolved.value || isUnderReportReview.value) {
    return false;
  }
  return !(inc.ativo === false || String(inc.ativo).toLowerCase() === 'false');
});

const openExpandedPhoto = (src, label = 'Foto ampliada') => {
  if (!src || isUnderReportReview.value) return;
  expandedPhotoUrl.value = src;
  expandedPhotoLabel.value = label;
  isPhotoExpanded.value = true;
};

const closeExpandedPhoto = () => {
  isPhotoExpanded.value = false;
};

const verificationBadge = computed(() => {
  if (activeIncident.value?.natureza === 'urbana') {
    return {
      type: 'urbana',
      icon: 'alert-triangle',
      label: 'Mobilidade urbana'
    };
  }
  const type = normalizeVerificacao(activeIncident.value?.verificacao ?? activeIncident.value?.verification);
  if (type === 'exclusiva') {
    return {
      type: 'exclusiva',
      icon: 'car',
      label: 'Vaga exclusiva'
    };
  }
  if (type === 'transferencia') {
    return {
      type: 'transferencia',
      icon: 'arrows-swap',
      label: 'Área de transferência'
    };
  }
  if (type === 'pedestre') {
    return {
      type: 'pedestre',
      icon: 'alert-triangle',
      label: 'Faixa de pedestres'
    };
  }
  if (type === 'rampa') {
    return {
      type: 'rampa',
      icon: 'alert-triangle',
      label: 'Rampa obstruída'
    };
  }
  return null;
});

const establishmentState = computed(() => resolveEstablishmentPublicState(activeIncident.value));

const establishmentBadge = computed(() => getEstablishmentBadgeMeta(establishmentState.value));

const establishmentFloorLabel = computed(() => {
  const inc = activeIncident.value;
  if (!inc || inc.estabelecimento_status === 'fora_perimetro') return '';
  return String(inc.estabelecimento_piso || '').trim();
});

const formattedEstablishmentActedAt = computed(() => {
  const raw = activeIncident.value?.estabelecimento_atuou_em;
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
});

const cleanStreetAndNeighborhood = (rawAddress, city) => {
  if (!rawAddress || typeof rawAddress !== 'string') return '';
  let addr = rawAddress.trim();
  if (addr.startsWith('Lat:')) return '';

  addr = addr.replace(/,\s*Brasil\s*$/i, '');
  addr = addr.replace(/,?\s*\d{5}-?\d{3}\s*/g, '');

  if (city) {
    const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const cityRegex = new RegExp(`[,–-]\\s*${escapedCity}.*$`, 'i');
    if (cityRegex.test(addr)) {
      addr = addr.replace(cityRegex, '');
    }
  }

  addr = addr.replace(/[,–-]\s*[A-Z]{2}\s*$/i, '');
  addr = addr.replace(/[,–-\s]+$/, '').trim();

  if (city && addr.toLowerCase() === city.toLowerCase()) {
    return '';
  }

  return addr;
};

const formatDateTimeValue = (rawVal) => {
  if (!rawVal) return '';
  const d = new Date(rawVal);
  if (Number.isNaN(d.getTime())) return String(rawVal);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} às ${hours}:${minutes}`;
};

const formattedDate = computed(() => {
  return formatDateTimeValue(activeIncident.value?.timestamp || activeIncident.value?.data);
});

const formattedResolutionDate = computed(() => {
  return formatDateTimeValue(activeIncident.value?.data_resolucao);
});

const isAddressFromStructuredFields = ref(false);

const buildStoredStreetAndNeighborhood = (inc) => {
  if (!inc) return '';
  const rua = String(inc.rua || '').trim();
  const bairro = String(inc.bairro || '').trim();
  if (rua && bairro) {
    if (rua.toLowerCase().includes(bairro.toLowerCase())) {
      return rua;
    }
    return `${rua} - ${bairro}`;
  }
  return rua || bairro;
};

const displayAddress = computed(() => {
  if (!addressText.value) return '';
  if (isAddressFromStructuredFields.value) {
    return addressText.value.trim();
  }
  return cleanStreetAndNeighborhood(addressText.value, activeIncident.value?.cidade || '');
});

const copyableAddressText = computed(() => {
  const inc = activeIncident.value || {};
  const cityState = [inc.cidade, inc.estado].filter(Boolean).join(' - ');
  return [displayAddress.value, cityState].filter(Boolean).join(', ');
});

const addressCopyStatus = ref('');
const addressCopyAnnouncement = ref('');
let addressCopyTimer = null;

const clearAddressCopyTimer = () => {
  if (addressCopyTimer) {
    clearTimeout(addressCopyTimer);
    addressCopyTimer = null;
  }
};

const handleCopyAddress = async () => {
  const text = copyableAddressText.value;
  if (!text) return;
  clearAddressCopyTimer();
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else if (typeof document !== 'undefined') {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    addressCopyStatus.value = 'copied';
    addressCopyAnnouncement.value = 'Endereço copiado!';
  } catch {
    addressCopyStatus.value = 'error';
    addressCopyAnnouncement.value = 'Não foi possível copiar o endereço.';
  }
  addressCopyTimer = setTimeout(() => {
    addressCopyStatus.value = '';
    addressCopyAnnouncement.value = '';
    addressCopyTimer = null;
  }, 2600);
};

const isReportModalOpen = ref(false);
const reportReasonCode = ref('');
const reportDetails = ref('');
const isSubmittingReport = ref(false);
const reportError = ref('');
const reportSuccess = ref(false);
const reportWasFlagged = ref(false);
const lastReportWasAddress = ref(false);
const isAddressReportSelected = computed(() => reportReasonCode.value === 'endereco_incorreto');

// Filtra motivos irrelevantes por natureza (oculta "credencial" em mobilidade urbana), duplicidade e estado resolvido
const reportReasonOptions = computed(() => {
  const isUrban = activeIncident.value?.natureza === 'urbana';
  const resolved = isIncidentResolved.value;
  return REPORT_REASON_PRESETS.filter((option) => {
    if (option.code === 'duplicada' && !isCurrentDuplicate.value) return false;
    if (option.code === 'credencial' && isUrban) return false;
    if (resolved && !RESOLVED_ALLOWED_REASON_CODES.has(option.code)) return false;
    return true;
  });
});

const isReportDetailsRequired = computed(() => reportReasonCode.value === 'outro');

const isResolveModalOpen = ref(false);
const showResolveCamera = ref(false);
const isProcessingResolvePhoto = ref(false);
const resolvedPhotoWebp = ref('');
const lastResolvePhotoFile = ref(null);
const resolvePhotoRetryable = ref(false);
const resolveDescription = ref('');
const isSubmittingResolve = ref(false);
const resolveError = ref('');
const resolveSuccess = ref(false);
const resolveAttemptedSubmit = ref(false);
const resolveAlreadyInValidation = ref(false);

const hasActiveSubOverlay = computed(
  () =>
    isPhotoExpanded.value ||
    isResolveModalOpen.value ||
    isReportModalOpen.value ||
    showResolveCamera.value
);

const resolveDescTrimmedLen = computed(() => resolveDescription.value.trim().length);
const isResolveDescInvalid = computed(
  () => resolveAttemptedSubmit.value && resolveDescTrimmedLen.value < RESOLVE_DESC_MIN_LENGTH
);

const isResolutionPending = computed(() => {
  if (isIncidentResolved.value) return false;
  const inc = activeIncident.value;
  return Boolean(
    (inc?.id && locallyPendingResolveIds.value.includes(inc.id)) ||
      inc?.resolvido_em_validacao === true ||
      inc?.status_resolucao === 'em_validacao'
  );
});

const handlePhotoLoaded = () => {
  isLoadingPhoto.value = false;
  hasPhotoLoadError.value = false;
};

const handlePhotoError = () => {
  isLoadingPhoto.value = false;
  hasPhotoLoadError.value = true;
};

const loadPhotoIfNeeded = async () => {
  const requestId = ++latestPhotoRequestId;
  const photos = incidentPhotosList.value;
  const safeIndex = Math.min(Math.max(0, currentPhotoIndex.value), Math.max(0, photos.length - 1));
  const nextPhoto = photos[safeIndex] || activeIncident.value?.fotoUrl || activeIncident.value?.maskedImageUrl || '';
  const nextResolvedPhoto = activeIncident.value?.foto_resolucao || '';
  hasPhotoLoadError.value = false;

  if (nextResolvedPhoto && !isUnderReportReview.value) {
    getCachedIncidentImageUrl(nextResolvedPhoto)
      .then((url) => {
        if (requestId !== latestPhotoRequestId) return;
        resolvedAfterPhoto.value = url;
      })
      .catch(() => {
        if (requestId !== latestPhotoRequestId) return;
        resolvedAfterPhoto.value = nextResolvedPhoto;
      });
  } else {
    resolvedAfterPhoto.value = '';
  }

  if (!nextPhoto || isUnderReportReview.value) {
    currentPhoto.value = '';
    isLoadingPhoto.value = false;
    return;
  }

  isLoadingPhoto.value = true;
  try {
    const cachedOrDirectUrl = await getCachedIncidentImageUrl(nextPhoto);
    if (requestId !== latestPhotoRequestId) return;
    currentPhoto.value = cachedOrDirectUrl;
  } catch {
    if (requestId !== latestPhotoRequestId) return;
    currentPhoto.value = nextPhoto;
  }

  await nextTick();
  if (requestId !== latestPhotoRequestId) return;
  if (photoImgRef.value?.complete && photoImgRef.value?.naturalWidth > 0) {
    isLoadingPhoto.value = false;
  }
};

const toggleIncidentPhoto = async () => {
  const list = incidentPhotosList.value;
  if (list.length <= 1) return;
  currentPhotoIndex.value = (currentPhotoIndex.value + 1) % list.length;
  await loadPhotoIfNeeded();
  if (isPhotoExpanded.value && currentPhoto.value) {
    expandedPhotoUrl.value = currentPhoto.value;
    expandedPhotoLabel.value = `Foto ${currentPhotoIndex.value + 1} de ${list.length}`;
  }
};

const resolveAddress = async () => {
  const requestId = ++latestAddressRequestId;
  const inc = activeIncident.value;
  if (!inc) return;

  const storedRua = String(inc.rua || '').trim();
  const storedStreetAndBairro = buildStoredStreetAndNeighborhood(inc);
  const wasManuallyCorrected = Boolean(String(inc.endereco_corrigido_em || '').trim());

  // Se o endereço já foi corrigido pela moderação ou já possui logradouro salvo no banco,
  // respeita o registro salvo sem sobrescrever com geocodificação reversa das coordenadas do pino.
  if (wasManuallyCorrected || storedRua) {
    isAddressFromStructuredFields.value = true;
    addressText.value = storedStreetAndBairro;
    isResolving.value = false;
    return;
  }

  isAddressFromStructuredFields.value = false;
  if (
    inc.description &&
    inc.description !== 'Infração registrada' &&
    !inc.description.startsWith('Veículo') &&
    !inc.description.startsWith('Infração')
  ) {
    addressText.value = inc.description;
  } else if (storedStreetAndBairro) {
    isAddressFromStructuredFields.value = true;
    addressText.value = storedStreetAndBairro;
  } else {
    addressText.value = '';
  }

  isResolving.value = true;
  try {
    const resolved = await getAddressFromCoords(inc.latitude, inc.longitude);
    if (requestId !== latestAddressRequestId) return;
    isAddressFromStructuredFields.value = false;
    addressText.value = resolved;
  } catch {
    if (requestId !== latestAddressRequestId) return;
    if (!addressText.value) {
      addressText.value = `Lat: ${Number(inc.latitude).toFixed(5)}, Lng: ${Number(inc.longitude).toFixed(5)}`;
    }
  } finally {
    if (requestId === latestAddressRequestId) {
      isResolving.value = false;
    }
  }
};

const handleOpenReport = () => {
  if (isUnderReportReview.value) return;
  isReportModalOpen.value = true;
  reportReasonCode.value = isCurrentDuplicate.value ? 'duplicada' : '';
  reportDetails.value = '';
  reportError.value = '';
  reportSuccess.value = false;
  reportWasFlagged.value = false;
};

const handleCancelReport = () => {
  if (isSubmittingReport.value) return;
  isReportModalOpen.value = false;
};

const handleOpenResolve = () => {
  if (isResolutionPending.value || isUnderReportReview.value) return;
  isResolveModalOpen.value = true;
  resolvedPhotoWebp.value = '';
  lastResolvePhotoFile.value = null;
  resolvePhotoRetryable.value = false;
  resolveDescription.value = '';
  resolveError.value = '';
  resolveSuccess.value = false;
  resolveAttemptedSubmit.value = false;
  resolveAlreadyInValidation.value = false;
};

const handleCancelResolve = () => {
  if (!isSubmittingResolve.value && !isProcessingResolvePhoto.value) {
    isResolveModalOpen.value = false;
  }
};

const handleClearResolvePhoto = () => {
  resolvedPhotoWebp.value = '';
  lastResolvePhotoFile.value = null;
  resolvePhotoRetryable.value = false;
  resolveError.value = '';
};

const handleOpenResolveGalleryFromCamera = () => {
  showResolveCamera.value = false;
  nextTick(() => {
    resolveGalleryInputRef.value?.click();
  });
};

// LGPD fail-closed: se o cliente de IA estiver indisponível ou retornar apiError, a foto NÃO é aceita
const processResolvePhoto = async (file) => {
  lastResolvePhotoFile.value = file;
  resolvePhotoRetryable.value = false;
  resolvedPhotoWebp.value = '';
  isProcessingResolvePhoto.value = true;
  resolveError.value = '';

  try {
    if (!geminiClient) {
      resolvePhotoRetryable.value = true;
      resolveError.value =
        'O serviço de verificação de privacidade está indisponível no momento. Para proteger rostos e placas, a foto não foi aceita. Tente novamente.';
      return;
    }

    const optimizedBase64 = await prepareImageForGemini(file);
    const analysis = await analyzeIncidentImage(geminiClient, optimizedBase64, 'urbana');

    if (!analysis || analysis.apiError) {
      resolvePhotoRetryable.value = true;
      resolveError.value =
        analysis?.rejectionReason ||
        'Não foi possível validar a privacidade da foto agora. Para proteger rostos e placas, a imagem não foi aceita. Tente novamente.';
      return;
    }

    recordCompletedAiValidation(resolveValidationAdUnit(config.public));

    if (analysis.isAiGenerated) {
      resolveError.value =
        analysis.rejectionReason ||
        'Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.';
      return;
    }
    if (!analysis.isAppropriate) {
      resolveError.value =
        'A imagem não pôde ser aceita pela verificação automática. Escolha outra foto nítida do local.';
      return;
    }
    if (analysis.isUrbanEnvironment === false) {
      resolveError.value =
        analysis.rejectionReason ||
        'A foto enviada não parece mostrar uma calçada, via pública ou ambiente urbano.';
      return;
    }

    const plates = Array.isArray(analysis.plates) ? analysis.plates : [];
    const faces = Array.isArray(analysis.faces) ? analysis.faces : [];
    const finalWebp = await blurSensitiveContentAndCompress(optimizedBase64, plates, faces);
    resolvedPhotoWebp.value = finalWebp;
    resolvePhotoRetryable.value = false;
  } catch (err) {
    console.error('Erro ao processar foto de resolução:', err?.name || 'erro_desconhecido');
    resolvePhotoRetryable.value = true;
    resolveError.value = 'Não foi possível processar a foto selecionada. Tente novamente ou escolha outra imagem.';
  } finally {
    isProcessingResolvePhoto.value = false;
  }
};

const handleRetryResolvePhoto = async () => {
  if (!lastResolvePhotoFile.value || isProcessingResolvePhoto.value) return;
  await processResolvePhoto(lastResolvePhotoFile.value);
};

const handleResolveFileSelected = async (e) => {
  const file = e.target?.files?.[0];
  if (file) {
    await processResolvePhoto(file);
  }
  if (e.target) e.target.value = '';
};

const handleResolvePhotoTaken = async (file) => {
  showResolveCamera.value = false;
  if (file) {
    await processResolvePhoto(file);
  }
};

const markIncidentAsPendingValidation = (targetIncident) => {
  const targetId = targetIncident?.id;
  if (!targetId) return;
  if (!locallyPendingResolveIds.value.includes(targetId)) {
    locallyPendingResolveIds.value = [...locallyPendingResolveIds.value, targetId];
  }
  emit('incidentUpdated', {
    id: targetId,
    resolvido_em_validacao: true,
    status_resolucao: 'em_validacao'
  });
};

const handleSubmitResolve = async () => {
  if (isResolutionPending.value || isSubmittingResolve.value || isProcessingResolvePhoto.value) return;
  resolveAttemptedSubmit.value = true;
  resolvePhotoRetryable.value = false;

  if (!resolvedPhotoWebp.value) {
    resolveError.value = 'Adicione uma foto mostrando que o problema foi resolvido.';
    return;
  }

  const trimmedDesc = resolveDescription.value.trim();
  if (trimmedDesc.length < RESOLVE_DESC_MIN_LENGTH) {
    const remaining = RESOLVE_DESC_MIN_LENGTH - trimmedDesc.length;
    resolveError.value = `Descreva o conserto com pelo menos ${RESOLVE_DESC_MIN_LENGTH} caracteres (${
      remaining === 1 ? 'falta 1' : `faltam ${remaining}`
    }).`;
    nextTick(() => resolveTextareaRef.value?.focus());
    return;
  }

  isSubmittingResolve.value = true;
  resolveError.value = '';

  try {
    const targetIncident = activeIncident.value;
    const serverResolvedPhoto = await resizeImageForServer(resolvedPhotoWebp.value);
    await submitUrbanResolutionToFirebase({
      ocorrenciaId: targetIncident?.id || '',
      foto: serverResolvedPhoto,
      descricao: trimmedDesc.slice(0, RESOLVE_DESC_MAX_LENGTH),
      incident: targetIncident
    });

    markIncidentAsPendingValidation(targetIncident);
    resolveSuccess.value = true;
    nextTick(() => focusInitialElement());
  } catch (err) {
    if (err?.code === 'ALREADY_IN_VALIDATION') {
      markIncidentAsPendingValidation(activeIncident.value);
      resolveAlreadyInValidation.value = true;
      resolveError.value = 'Esta ocorrência já foi sinalizada como resolvida e está sob validação.';
      return;
    }
    console.error('Erro ao salvar resolução no Firebase:', err?.code || 'erro_desconhecido');
    resolveError.value = 'Não foi possível enviar o registro no momento. Tente novamente.';
  } finally {
    isSubmittingResolve.value = false;
  }
};

const REPORT_USER_FACING_ERROR_CODES = ['ALREADY_REPORTED', 'REPORT_RATE_LIMITED', 'INVALID_REPORT_REASON'];

const handleSubmitReport = async () => {
  if (isSubmittingReport.value) return;
  if (!reportReasonCode.value) {
    reportError.value = 'Selecione o motivo do reporte.';
    return;
  }

  let composedReason = '';
  try {
    composedReason = buildReportReason(reportReasonCode.value, reportDetails.value);
  } catch (err) {
    reportError.value =
      err?.code === 'INVALID_REPORT_REASON' && err?.message
        ? err.message
        : 'Verifique o motivo informado e tente novamente.';
    return;
  }

  isSubmittingReport.value = true;
  reportError.value = '';

  try {
    const targetIncident = activeIncident.value;
    const id = targetIncident?.id || '';
    const res = await reportIncidentInFirebase(id, composedReason, targetIncident);

    reportWasFlagged.value = Boolean(res?.flagged);
    lastReportWasAddress.value = reportReasonCode.value === 'endereco_incorreto';
    reportSuccess.value = true;

    if (res?.flagged && id) {
      if (!locallyFlaggedIds.value.includes(id)) {
        locallyFlaggedIds.value = [...locallyFlaggedIds.value, id];
      }
      isPhotoExpanded.value = false;
      currentPhoto.value = '';
      resolvedAfterPhoto.value = '';
      const { groupItems: _groupItems, initialPageIndex: _initialPageIndex, ...baseIncident } = targetIncident || {};
      const updatedIncident = stripPhotosFromFlaggedIncident({
        ...baseIncident,
        id,
        ativo: true,
        em_revisao_denuncia: true,
        data_revisao_denuncia: res.reviewFlaggedAt || new Date().toISOString(),
        motivo_denuncia: res.reason || composedReason
      });
      emit('incidentReported', updatedIncident);
    }

    nextTick(() => focusInitialElement());
  } catch (err) {
    if (REPORT_USER_FACING_ERROR_CODES.includes(err?.code) && err?.message) {
      reportError.value = err.message;
    } else {
      console.error('Erro ao reportar ocorrência:', err?.code || 'erro_desconhecido');
      reportError.value = 'Não foi possível enviar o reporte no momento. Tente novamente.';
    }
  } finally {
    isSubmittingReport.value = false;
  }
};

const isSharingIncident = ref(false);
const shareTooltipState = ref('');
let shareFeedbackTimer = null;

const shareFeedbackMessage = computed(() => {
  if (shareTooltipState.value === 'downloaded') return 'Imagem baixada!';
  if (shareTooltipState.value === 'shared') return 'Imagem compartilhada!';
  if (shareTooltipState.value === 'error') return 'Erro ao gerar imagem';
  return '';
});

const clearShareTooltipTimers = () => {
  if (shareFeedbackTimer) {
    clearTimeout(shareFeedbackTimer);
    shareFeedbackTimer = null;
  }
};

const buildShareLocationString = () => {
  const inc = activeIncident.value || {};
  let streetPart = (displayAddress.value || inc.rua || '').trim();
  const bairroPart = (inc.bairro || '').trim();
  if (bairroPart && streetPart && !streetPart.toLowerCase().includes(bairroPart.toLowerCase())) {
    streetPart = `${streetPart} - ${bairroPart}`;
  } else if (!streetPart && bairroPart) {
    streetPart = bairroPart;
  }
  const cityState = [inc.cidade, inc.estado].filter(Boolean).join(' - ');
  return [streetPart, cityState].filter(Boolean).join(' • ') || 'Localização registrada no mapa';
};

const canShareIncident = computed(() => {
  if (isSharingIncident.value || isUnderReportReview.value) return false;
  const inc = activeIncident.value;
  return Boolean(currentPhoto.value || inc?.fotoUrl || inc?.maskedImageUrl);
});

const buildIncidentShareUrl = (inc) => {
  const token = encodeIncidentShareToken(
    Number(inc?.latitude),
    Number(inc?.longitude),
    inc?.timestamp || inc?.data
  );
  return token
    ? `https://www.valepcd.com.br/multei?p=${encodeURIComponent(token)}`
    : 'https://www.valepcd.com.br/multei';
};

const shareOrDownloadCardFile = async (file, shareUrl) => {
  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] });

  if (canShareFiles) {
    try {
      await navigator.share({
        files: [file],
        title: 'Ocorrência no Multei',
        text: `Veja esta ocorrência no mapa do Multei: ${shareUrl}`
      });
      return 'shared';
    } catch (shareErr) {
      if (shareErr?.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  downloadGeneratedCardFile(file);
  return 'downloaded';
};

const handleShareIncident = async () => {
  if (!canShareIncident.value) return;
  const inc = activeIncident.value;
  const primaryPhoto = currentPhoto.value || inc?.fotoUrl || inc?.maskedImageUrl || '';
  if (!primaryPhoto) return;

  const clickStartedAt = Date.now();
  isSharingIncident.value = true;
  shareTooltipState.value = '';
  clearShareTooltipTimers();

  try {
    const resolvedPhoto = isIncidentResolved.value
      ? resolvedAfterPhoto.value || inc?.foto_resolucao || ''
      : '';

    const file = await generateIncidentShareCardFile(
      {
        photoUrl: primaryPhoto,
        resolvedPhotoUrl: resolvedPhoto,
        isResolved: isIncidentResolved.value,
        natureza: inc?.natureza,
        verificacao: inc?.verificacao ?? inc?.verification,
        descricao: inc?.descricao,
        cidade: inc?.cidade,
        estado: inc?.estado,
        locationText: buildShareLocationString(),
        latitude: Number(inc?.latitude),
        longitude: Number(inc?.longitude),
        timestamp: inc?.timestamp || inc?.data
      },
      'image/jpeg'
    );

    const outcome = await shareOrDownloadCardFile(file, buildIncidentShareUrl(inc));

    if (outcome === 'cancelled') {
      isSharingIncident.value = false;
      shareTooltipState.value = '';
      return;
    }

    const elapsed = Date.now() - clickStartedAt;
    const waitMs = outcome === 'shared' ? 0 : Math.max(0, 250 - elapsed);
    shareFeedbackTimer = setTimeout(() => {
      isSharingIncident.value = false;
      shareTooltipState.value = outcome;
      shareFeedbackTimer = setTimeout(() => {
        shareTooltipState.value = '';
        shareFeedbackTimer = null;
      }, 3200);
    }, waitMs);
  } catch (err) {
    console.error('Erro ao compartilhar ocorrência:', err?.name || 'erro_desconhecido');
    isSharingIncident.value = false;
    shareTooltipState.value = 'error';
    shareFeedbackTimer = setTimeout(() => {
      shareTooltipState.value = '';
      shareFeedbackTimer = null;
    }, 3200);
  }
};

const hasDirtyNestedAlertInput = () => {
  const root = modalCardRef.value;
  if (!root) return false;
  const fields = root.querySelectorAll('.resolution-alert-slot input');
  for (const field of fields) {
    if (String(field.value || '').trim().length > 0) return true;
  }
  return false;
};

const handleBackdropClick = () => {
  if (
    hasActiveSubOverlay.value ||
    isSubmittingReport.value ||
    isSubmittingResolve.value ||
    isProcessingResolvePhoto.value ||
    resolveDescription.value.trim().length > 0 ||
    reportDetails.value.trim().length > 0 ||
    hasDirtyNestedAlertInput()
  ) {
    return;
  }
  emit('close');
};

onUnmounted(() => {
  latestPhotoRequestId += 1;
  latestAddressRequestId += 1;
  clearShareTooltipTimers();
  clearAddressCopyTimer();
});

const { focusInitialElement } = useModalAccessibility({
  modalRef: modalCardRef,
  canClose: () =>
    !isSubmittingReport.value &&
    !isSubmittingResolve.value &&
    !isProcessingResolvePhoto.value,
  onRequestClose: () => {
    if (showResolveCamera.value) {
      showResolveCamera.value = false;
      return 'subview';
    }
    if (isPhotoExpanded.value) {
      isPhotoExpanded.value = false;
      return 'subview';
    }
    if (isResolveModalOpen.value) {
      handleCancelResolve();
      return 'subview';
    }
    if (isReportModalOpen.value) {
      handleCancelReport();
      return 'subview';
    }
    emit('close');
    return 'closed';
  }
});

watch([isReportModalOpen, isResolveModalOpen, showResolveCamera, isPhotoExpanded], () => {
  nextTick(() => {
    focusInitialElement();
  });
});

watch(resolveDescription, () => {
  if (resolveAttemptedSubmit.value && resolveDescTrimmedLen.value >= RESOLVE_DESC_MIN_LENGTH && !resolvePhotoRetryable.value) {
    resolveError.value = '';
  }
});

onMounted(() => {
  syncPageJumpInput();
  resolveAddress();
  loadPhotoIfNeeded();
});

watch(
  () => props.incident,
  (newInc) => {
    currentPageIndex.value = Number(newInc?.initialPageIndex) || 0;
    syncPageJumpInput();
    currentPhotoIndex.value = 0;
    isPhotoExpanded.value = false;
    clearShareTooltipTimers();
    clearAddressCopyTimer();
    shareTooltipState.value = '';
    addressCopyStatus.value = '';
    addressCopyAnnouncement.value = '';
    resolveAddress();
    loadPhotoIfNeeded();
  }
);

watch(currentPageIndex, () => {
  syncPageJumpInput();
  currentPhotoIndex.value = 0;
  isPhotoExpanded.value = false;
  clearShareTooltipTimers();
  clearAddressCopyTimer();
  shareTooltipState.value = '';
  addressCopyStatus.value = '';
  addressCopyAnnouncement.value = '';
  resolveAddress();
  loadPhotoIfNeeded();
});

watch(
  () => [
    activeIncident.value?.id,
    activeIncident.value?.rua,
    activeIncident.value?.bairro,
    activeIncident.value?.cidade,
    activeIncident.value?.estado,
    activeIncident.value?.endereco_corrigido_em
  ],
  () => {
    resolveAddress();
  }
);

watch(isUnderReportReview, (flagged) => {
  if (!flagged) return;
  isPhotoExpanded.value = false;
  expandedPhotoUrl.value = '';
  currentPhoto.value = '';
  resolvedAfterPhoto.value = '';
  isLoadingPhoto.value = false;
});
</script>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.72);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 9999;
  overscroll-behavior: contain;
}

.modal-card {
  position: relative;
  background-color: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  border-radius: var(--radius-lg, 20px);
  max-width: 540px;
  width: 100%;
  max-height: 90vh;
  max-height: 90dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 30px -8px rgba(0, 0, 0, 0.34);
  border: 1px solid var(--mp-border, rgba(15, 23, 42, 0.12));
}

.modal-card.is-resolved-modal {
  max-width: 720px;
}

.modal-card-body {
  padding: 1.5rem 1.75rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  flex: 1 1 auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.modal-header-title-group {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.modal-title {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--mp-text, #0f172a);
  line-height: 1.25;
}

.title-ico.is-resolved {
  color: var(--mp-success-fg, #047857);
  flex-shrink: 0;
}

.modal-header-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.btn-close {
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  color: var(--mp-text-muted, #475569);
  min-width: 44px;
  min-height: 44px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-close:hover:not(:disabled) {
  background: var(--mp-surface-subtle, #f1f5f9);
  color: var(--mp-text, #0f172a);
}

.btn-close:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* --- Paginação compacta com salto numérico direto --- */
.incident-pagination-bar {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.5rem 0.6rem;
  margin-bottom: 1rem;
  background-color: var(--mp-surface-subtle, #f8fafc);
  border: 1px solid var(--mp-border, #e2e8f0);
  border-radius: 12px;
}

.pagination-jump-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.btn-page-nav {
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  border: 1px solid var(--mp-border-strong, #cbd5e1);
  border-radius: 10px;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-page-nav:hover:not(:disabled) {
  background-color: var(--mp-primary-soft, rgba(134, 0, 125, 0.08));
  border-color: var(--mp-primary, #86007d);
}

.btn-page-nav:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.pagination-jump-control {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-width: 0;
  flex: 1 1 auto;
}

.page-jump-input {
  width: 3.8rem;
  min-height: 40px;
  padding: 0.25rem 0.4rem;
  border-radius: 8px;
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  font-family: inherit;
  font-size: 1rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  text-align: center;
  outline: 2px solid transparent;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.page-jump-input:focus {
  border-color: var(--mp-primary, #86007d);
  box-shadow: var(--mp-focus-ring, 0 0 0 3px rgba(134, 0, 125, 0.28));
}

.pagination-total-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--mp-text-muted, #475569);
  font-variant-numeric: tabular-nums;
}

.pagination-status-text {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  font-size: 0.8125rem;
  color: var(--mp-text-muted, #475569);
}

.tag-duplicate-rec {
  color: var(--mp-warn-fg, #92400e);
}

.tag-primary-rec {
  color: var(--mp-primary-ink, #6b0064);
}

/* --- Foto e barra de metadados acima (sem sobreposição) --- */
.modal-image-wrapper {
  margin-bottom: 1.25rem;
}

.photo-meta-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.55rem;
}

.verification-photo-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.34rem 0.78rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: #ffffff;
  background-color: var(--mp-primary, #86007d);
}

.verification-photo-badge.is-urbana {
  background-color: var(--mp-urban-bg, #854d0e);
  color: var(--mp-urban-fg, #ffffff);
}

.establishment-public-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.36rem;
  padding: 0.34rem 0.78rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.2;
}

.establishment-public-badge.is-notified {
  background-color: rgba(57, 87, 128, 0.12);
  color: #395780;
  border: 1px solid rgba(57, 87, 128, 0.32);
}

.establishment-public-badge.is-acted {
  background-color: #ecfdf5;
  color: #166534;
  border: 1px solid #86efac;
}

.establishment-public-badge.is-expired {
  background-color: #fef2f2;
  color: #991b1b;
  border: 1px solid #fca5a5;
}

:global([data-theme="dark"] .establishment-public-badge.is-notified),
:global(.multei-page-root.is-dark .establishment-public-badge.is-notified) {
  background-color: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
  border-color: rgba(208, 228, 255, 0.36);
}

:global([data-theme="dark"] .establishment-public-badge.is-acted),
:global(.multei-page-root.is-dark .establishment-public-badge.is-acted) {
  background-color: rgba(202, 248, 206, 0.14);
  color: #caf8ce;
  border-color: rgba(202, 248, 206, 0.36);
}

:global([data-theme="dark"] .establishment-public-badge.is-expired),
:global(.multei-page-root.is-dark .establishment-public-badge.is-expired) {
  background-color: rgba(255, 163, 163, 0.14);
  color: #ffa3a3;
  border-color: rgba(255, 163, 163, 0.36);
}

.establishment-public-box {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.85rem 0.95rem;
  border-radius: 12px;
  font-size: 0.875rem;
  line-height: 1.5;
}

.establishment-public-box.is-notified {
  flex-direction: row;
  align-items: flex-start;
  gap: 0.55rem;
  background-color: rgba(57, 87, 128, 0.08);
  border: 1px solid rgba(57, 87, 128, 0.25);
  color: #243b59;
}

.establishment-public-box.is-acted {
  background-color: #ecfdf5;
  border: 1px solid #86efac;
  color: #14532d;
}

.establishment-public-box.is-expired {
  flex-direction: row;
  align-items: flex-start;
  gap: 0.55rem;
  background-color: #fef2f2;
  border: 1px solid #fecaca;
  color: #7f1d1d;
}

:global([data-theme="dark"] .establishment-public-box.is-notified),
:global(.multei-page-root.is-dark .establishment-public-box.is-notified) {
  background-color: rgba(208, 228, 255, 0.1);
  border-color: rgba(208, 228, 255, 0.3);
  color: #d0e4ff;
}

:global([data-theme="dark"] .establishment-public-box.is-acted),
:global(.multei-page-root.is-dark .establishment-public-box.is-acted) {
  background-color: rgba(202, 248, 206, 0.1);
  border-color: rgba(202, 248, 206, 0.3);
  color: #e2f9e5;
}

:global([data-theme="dark"] .establishment-public-box.is-expired),
:global(.multei-page-root.is-dark .establishment-public-box.is-expired) {
  background-color: rgba(255, 163, 163, 0.1);
  border-color: rgba(255, 163, 163, 0.3);
  color: #ffd0d0;
}

.establishment-public-box-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.establishment-public-box-title {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-weight: 700;
}

.establishment-public-box-date {
  font-size: 0.78rem;
  opacity: 0.85;
  font-variant-numeric: tabular-nums;
}

.establishment-public-box-note {
  margin: 0;
  color: inherit;
}

.establishment-public-photo-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  align-self: flex-start;
  margin-top: 0.2rem;
  padding: 0.3rem 0.75rem 0.3rem 0.3rem;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid currentColor;
  background: transparent;
  color: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.establishment-public-photo-img {
  width: 44px;
  height: 36px;
  object-fit: cover;
  border-radius: 6px;
}

.photo-duplicity-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.32rem 0.7rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--mp-warn-fg, #78350f);
  background-color: var(--mp-warn-bg, #fef3c7);
  border: 1px solid var(--mp-warn-border, #f59e0b);
}

.btn-switch-photo-bar {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  min-height: 36px;
  padding: 0.32rem 0.78rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--mp-text, #0f172a);
  background: var(--mp-surface-subtle, #f1f5f9);
  border: 1px solid var(--mp-border-strong, #cbd5e1);
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-switch-photo-bar:hover {
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.1));
  border-color: var(--mp-primary, #86007d);
}

.resolution-pending-banner {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.55rem;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.1));
  border: 1px solid rgba(134, 0, 125, 0.3);
  color: var(--mp-primary-ink, #6b0064);
  font-size: 0.84rem;
  font-weight: 700;
  line-height: 1.35;
}

.photo-stage {
  position: relative;
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--mp-surface-subtle, #f1f5f9);
  border-radius: var(--radius-md, 12px);
  overflow: hidden;
  border: 1px solid var(--mp-border, #e2e8f0);
}

.photo-zoom-trigger {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  margin: 0;
  border: none;
  background: #020617;
  cursor: zoom-in;
  text-align: center;
}

.photo-zoom-trigger.is-ba-trigger {
  height: 100%;
}

.photo-zoom-trigger.is-hidden-while-loading {
  position: absolute;
  inset: 0;
  opacity: 0;
  pointer-events: none;
}

.photo-zoom-trigger:focus-visible {
  outline: 3px solid var(--mp-primary, #86007d);
  outline-offset: -3px;
}

.photo-zoom-hint {
  position: absolute;
  right: 0.6rem;
  bottom: 0.6rem;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.68rem;
  border-radius: 9999px;
  background: rgba(15, 23, 42, 0.82);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 700;
  pointer-events: none;
}

.incident-image {
  width: 100%;
  max-height: 45vh;
  max-height: 45dvh;
  object-fit: scale-down;
  display: block;
  transition: opacity 0.2s ease;
}

.photo-zoom-trigger:hover .incident-image {
  opacity: 0.94;
}

.image-loading-placeholder {
  width: 100%;
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--mp-surface-subtle, #f1f5f9);
  gap: 0.65rem;
  padding: 2rem 1rem;
  z-index: 2;
}

.image-loading-text {
  font-size: 0.88rem;
  color: var(--mp-text-muted, #475569);
  font-weight: 600;
}

.image-empty-placeholder {
  width: 100%;
  min-height: 210px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  background: var(--mp-surface-subtle, #f8fafc);
  color: var(--mp-text-muted, #475569);
  font-size: 0.92rem;
  padding: 1rem;
}

.privacy-note {
  font-size: 0.8125rem;
  color: var(--mp-text-muted, #475569);
  margin: 0.55rem 0 0;
  line-height: 1.45;
  text-align: left;
}

/* --- Metadados da ocorrência --- */
.modal-info-list {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  margin-bottom: 1.25rem;
}

.info-row {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.info-icon {
  color: var(--mp-primary, #86007d);
  flex-shrink: 0;
  margin-top: 0.15rem;
}

.info-content {
  min-width: 0;
  flex: 1 1 auto;
}

.info-label {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--mp-text-muted, #475569);
}

.info-val {
  margin: 0.15rem 0 0;
  font-size: 0.98rem;
  color: var(--mp-text, #0f172a);
  line-height: 1.45;
}

.info-city {
  margin: 0.15rem 0 0.1rem;
  font-weight: 700;
  color: var(--mp-primary-ink, #6b0064);
  font-size: 0.95rem;
}

.info-address {
  margin: 0;
  min-height: 1.4em;
  font-weight: 600;
  color: var(--mp-text, #0f172a);
  font-size: 0.96rem;
  line-height: 1.4;
}

.info-address.is-resolving {
  color: var(--mp-text-muted, #475569);
  font-weight: 500;
}

.info-floor-tag {
  margin: 0.42rem 0 0;
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.28rem 0.65rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-brand-border, #c06cb9);
  background: var(--mp-brand-tint, #fdf2fc);
  color: var(--mp-brand-ink, #6d0066);
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.3;
  max-width: 100%;
}

.info-floor-tag strong {
  font-weight: 800;
}

.address-actions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.btn-copy-address {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.45rem 0.9rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-border-strong, #cbd5e1);
  background: var(--mp-surface-subtle, #f8fafc);
  color: var(--mp-text, #0f172a);
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-copy-address:hover {
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.08));
  border-color: var(--mp-primary, #86007d);
}

/* --- Rodapé de ações (único Compartilhar + único Reportar) --- */
.resolution-alert-slot {
  margin-bottom: 1rem;
}

.modal-footer {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  padding-top: 0.9rem;
  border-top: 1px solid var(--mp-border, #e2e8f0);
}

.modal-footer.is-resolved-footer {
  justify-content: space-between;
}

.modal-footer-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  width: 100%;
}

.btn-report,
.btn-share-incident,
.btn-resolved,
.btn-danger,
.btn-success,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
  min-height: 44px;
  padding: 0.55rem 1.05rem;
  border-radius: 9999px;
  font-family: inherit;
  font-weight: 700;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
}

.btn-report {
  background: transparent;
  color: var(--mp-danger-ink, #b91c1c);
  border: 1.5px solid var(--mp-danger-border, rgba(185, 28, 28, 0.4));
}

.btn-report:hover {
  background: var(--mp-danger-tint, #fee2e2);
  border-color: var(--mp-danger-ink, #b91c1c);
}

.share-btn-tooltip-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.btn-share-incident {
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.08));
  color: var(--mp-primary-ink, #6b0064);
  border: 1.5px solid rgba(134, 0, 125, 0.38);
}

.btn-share-incident:hover:not(:disabled) {
  background: var(--mp-primary, #86007d);
  color: #ffffff;
  border-color: var(--mp-primary, #86007d);
}

.btn-share-incident:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.share-action-tooltip {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translate(-50%, 4px);
  z-index: 40;
  white-space: nowrap;
  padding: 0.36rem 0.72rem;
  border-radius: 8px;
  font-size: 0.8125rem;
  font-weight: 700;
  background-color: #1e293b;
  color: #ffffff;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
}

.share-action-tooltip.is-active {
  opacity: 1;
  visibility: visible;
  transform: translate(-50%, 0);
}

.share-action-tooltip.is-success {
  background-color: #50004b;
}

.share-action-tooltip.is-error {
  background-color: #b91c1c;
}

.btn-resolved,
.btn-success {
  background-color: var(--mp-primary, #86007d);
  color: #ffffff;
  border: 1.5px solid var(--mp-primary, #86007d);
}

.btn-resolved:hover:not(:disabled),
.btn-success:hover:not(:disabled) {
  background-color: var(--mp-primary-hover, #6d0066);
  border-color: var(--mp-primary-hover, #6d0066);
}

.btn-danger {
  background: #b91c1c;
  color: #ffffff;
  border: 1.5px solid #b91c1c;
}

.btn-danger:hover:not(:disabled) {
  background: #991b1b;
  border-color: #991b1b;
}

.btn-secondary {
  background: var(--mp-surface-subtle, #f1f5f9);
  color: var(--mp-text, #0f172a);
  border: 1px solid var(--mp-border-strong, #cbd5e1);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--mp-border, #e2e8f0);
}

.btn-danger:disabled,
.btn-success:disabled,
.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* --- Lightbox acessível --- */
.photo-expanded-overlay {
  position: fixed;
  inset: 0;
  z-index: 10050;
  background-color: rgba(2, 6, 23, 0.94);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  display: flex;
  flex-direction: column;
  padding: max(0.75rem, env(safe-area-inset-top)) 0.75rem max(0.75rem, env(safe-area-inset-bottom));
}

.photo-expanded-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.6rem;
  padding-bottom: 0.65rem;
}

.photo-expanded-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  color: #f8fafc;
}

.photo-expanded-title {
  font-size: 0.9rem;
  font-weight: 700;
}

.photo-expanded-pending-pill {
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  font-size: 0.76rem;
  font-weight: 700;
  background: #86007d;
  color: #ffffff;
}

.photo-expanded-controls {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin-left: auto;
}

.btn-lightbox-action,
.btn-lightbox-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.38rem;
  min-width: 44px;
  min-height: 44px;
  padding: 0.45rem 0.95rem;
  border-radius: 9999px;
  border: 1.5px solid rgba(255, 255, 255, 0.48);
  background: rgba(15, 23, 42, 0.85);
  color: #ffffff;
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-lightbox-close:hover,
.btn-lightbox-action:hover {
  background: var(--mp-primary, #86007d);
  border-color: #ffffff;
}

.photo-expanded-stage {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
}

.photo-expanded-img {
  max-width: 96vw;
  max-height: 84vh;
  max-height: 84dvh;
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 10px;
}

/* --- Sub-diálogos (Resolver / Reportar) --- */
.report-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.82);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  border-radius: inherit;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  overflow-y: auto;
}

.report-card {
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  border: 1px solid var(--mp-border, #e2e8f0);
  border-radius: 16px;
  width: 100%;
  max-width: 450px;
  padding: 1.35rem;
  box-shadow: 0 15px 30px rgba(0, 0, 0, 0.28);
  max-height: 92%;
  overflow-y: auto;
}

.report-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.85rem;
}

.report-title,
.resolve-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
}

.report-title {
  color: var(--mp-danger-ink, #b91c1c);
}

.resolve-title {
  color: var(--mp-primary-ink, #6b0064);
}

.report-hint {
  margin: 0 0 0.85rem;
  font-size: 0.88rem;
  color: var(--mp-text-muted, #475569);
  line-height: 1.45;
}

.resolve-photo-section {
  margin-bottom: 0.95rem;
}

.resolve-photo-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 1.35rem;
  background: var(--mp-surface-subtle, #f8fafc);
  border: 1px dashed var(--mp-border-strong, #cbd5e1);
  border-radius: 12px;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--mp-text-muted, #475569);
  text-align: center;
}

.resolve-photo-preview-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
}

.resolve-photo-preview {
  width: 100%;
  max-height: 200px;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid var(--mp-border-strong, #cbd5e1);
}

.btn-change-resolve-photo {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 44px;
  background: transparent;
  border: 1px solid var(--mp-border-strong, #cbd5e1);
  color: var(--mp-text, #0f172a);
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 600;
  padding: 0.4rem 0.9rem;
  border-radius: 9999px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-change-resolve-photo:hover:not(:disabled) {
  background: var(--mp-surface-subtle, #f1f5f9);
}

.resolve-upload-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
}

.btn-resolve-upload {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  width: 100%;
  min-height: 52px;
  padding: 0.7rem 0.75rem;
  font-family: inherit;
  background: var(--mp-surface-subtle, #f8fafc);
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
  border-radius: 12px;
  color: var(--mp-text, #0f172a);
  font-weight: 700;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.btn-resolve-upload.is-primary-resolve {
  background: var(--mp-primary, #86007d);
  border-color: var(--mp-primary, #86007d);
  color: #ffffff;
}

.btn-resolve-upload.is-primary-resolve:hover {
  background: var(--mp-primary-hover, #6d0066);
  border-color: var(--mp-primary-hover, #6d0066);
}

.btn-resolve-upload:not(.is-primary-resolve):hover {
  border-color: var(--mp-primary, #86007d);
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.08));
}

.hidden-file-input {
  display: none;
}

.resolve-desc-field,
.report-details-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.resolve-desc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.resolve-desc-label {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--mp-text, #0f172a);
}

.resolve-desc-counter {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--mp-text-muted, #475569);
  font-variant-numeric: tabular-nums;
}

.resolve-desc-counter.is-ready {
  color: var(--mp-success-fg, #065f46);
}

.resolve-desc-counter.is-limit {
  color: var(--mp-warn-fg, #92400e);
}

.report-textarea,
.resolve-textarea {
  width: 100%;
  min-height: 96px;
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
  border-radius: 10px;
  padding: 0.75rem;
  font-family: inherit;
  font-size: 1rem;
  line-height: 1.45;
  color: var(--mp-text, #0f172a);
  background: var(--mp-surface, #ffffff);
  resize: vertical;
  outline: 2px solid transparent;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  box-sizing: border-box;
}

.report-textarea:focus {
  border-color: #b91c1c;
  box-shadow: 0 0 0 3px rgba(185, 28, 28, 0.22);
}

.resolve-textarea:focus {
  border-color: var(--mp-primary, #86007d);
  box-shadow: var(--mp-focus-ring, 0 0 0 3px rgba(134, 0, 125, 0.28));
}

.report-textarea[aria-invalid='true'],
.resolve-textarea[aria-invalid='true'] {
  border-color: #b91c1c;
}

.report-details-hint {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--mp-text-muted, #475569);
}

.resolve-error-box {
  margin-top: 0.6rem;
  padding: 0.65rem 0.8rem;
  border-radius: 10px;
  background: var(--mp-danger-tint, #fef2f2);
  border: 1px solid var(--mp-danger-border, #fca5a5);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.report-error-msg {
  color: var(--mp-danger-ink, #991b1b);
  font-size: 0.84rem;
  font-weight: 600;
  margin: 0.45rem 0 0;
  line-height: 1.4;
}

.resolve-error-box .report-error-msg {
  margin: 0;
}

.btn-retry-resolve-photo {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 40px;
  padding: 0.35rem 0.85rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-danger-ink, #991b1b);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-danger-ink, #991b1b);
  font-family: inherit;
  font-size: 0.8125rem;
  font-weight: 700;
  cursor: pointer;
}

.report-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-top: 1rem;
}

.report-success-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 0.75rem 0;
  gap: 0.4rem;
}

.report-success-icon {
  color: var(--mp-success-fg, #047857);
  display: inline-flex;
}

.report-success-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  color: var(--mp-success-fg, #065f46);
}

.report-success-desc {
  margin: 0;
  font-size: 0.9rem;
  color: var(--mp-text-muted, #475569);
  line-height: 1.45;
}

.report-success-close {
  margin-top: 0.75rem;
}

/* --- Comparativo Antes e Depois --- */
.before-after-section {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  margin-bottom: 1.15rem;
}

.before-after-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.ba-card {
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  overflow: hidden;
  background: var(--mp-surface-subtle, #f8fafc);
  border: 1.5px solid var(--mp-border-strong, #cbd5e1);
}

.ba-card-before {
  border-color: var(--mp-urban-bg, #854d0e);
}

.ba-card-after {
  border-color: var(--mp-success-fg, #15803d);
}

.ba-card-header {
  padding: 0.5rem 0.8rem;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.ba-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.ba-header-before {
  background: var(--mp-warn-bg, #fef3c7);
  color: var(--mp-warn-fg, #78350f);
  border-bottom: 1px solid var(--mp-warn-border, #f59e0b);
}

.ba-header-after {
  background: var(--mp-success-bg, #dcfce7);
  color: var(--mp-success-fg, #166534);
  border-bottom: 1px solid var(--mp-success-border, #86efac);
}

.ba-photo-stage {
  width: 100%;
  height: 210px;
  background: #020617;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.ba-photo-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.2s ease;
}

.photo-zoom-trigger:hover .ba-photo-img {
  transform: scale(1.02);
}

.ba-date-highlight {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.6rem 0.8rem;
  font-size: 0.84rem;
}

.ba-date-before {
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  border-bottom: 1px solid var(--mp-border, #e2e8f0);
}

.ba-date-after {
  background: var(--mp-surface, #ffffff);
  color: var(--mp-text, #0f172a);
  border-bottom: 1px solid var(--mp-border, #e2e8f0);
}

.ba-date-label {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--mp-text-muted, #475569);
}

.ba-date-value {
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--mp-text, #0f172a);
}

.ba-desc-text {
  margin: 0;
  padding: 0.7rem 0.8rem;
  font-size: 0.85rem;
  line-height: 1.45;
  color: var(--mp-text, #0f172a);
}

.ba-location-box {
  margin-bottom: 0;
}

/* --- Revisão de denúncia --- */
.image-report-review-placeholder {
  width: 100%;
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 2rem 1rem;
  background: var(--mp-surface-subtle, #f1f5f9);
  border: 1px dashed var(--mp-border-strong, #94a3b8);
  border-radius: var(--radius-md, 12px);
  text-align: center;
}

.report-review-seal {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.5rem 1.05rem;
  background: #9a3412;
  color: #ffffff;
  font-size: 0.9rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border-radius: 9999px;
}

.report-review-placeholder-text {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--mp-text-muted, #475569);
}

/* --- Motivos de reporte --- */
.report-reason-fieldset {
  border: none;
  margin: 0 0 0.85rem;
  padding: 0;
  min-width: 0;
}

.report-reason-legend {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--mp-text, #0f172a);
  margin-bottom: 0.5rem;
  padding: 0;
}

.report-reason-options {
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
}

.report-reason-option {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 44px;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--mp-border-strong, #cbd5e1);
  border-radius: 10px;
  font-size: 0.9rem;
  line-height: 1.35;
  color: var(--mp-text, #0f172a);
  background: var(--mp-surface, #ffffff);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.report-reason-option:hover {
  border-color: var(--mp-danger-ink, #b91c1c);
}

.report-reason-option.is-selected {
  border-color: var(--mp-danger-ink, #b91c1c);
  background: var(--mp-danger-tint, #fef2f2);
}

.report-reason-radio {
  accent-color: #b91c1c;
  flex-shrink: 0;
}

.report-reason-option:has(.report-reason-radio:focus-visible) {
  outline: 2px solid #b91c1c;
  outline-offset: 2px;
}

@media (max-width: 640px) {
  .modal-backdrop {
    padding: 0.5rem;
  }

  .modal-card {
    border-radius: 18px;
  }

  .modal-card-body {
    padding: 1rem;
  }

  .before-after-grid {
    grid-template-columns: 1fr;
  }

  .ba-photo-stage {
    height: 190px;
  }

  .pagination-total-label {
    font-size: 0.8125rem;
  }

  .btn-resolved {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .incident-image,
  .ba-photo-img,
  .btn-close,
  .btn-page-nav,
  .page-jump-input,
  .btn-switch-photo-bar,
  .btn-copy-address,
  .btn-report,
  .btn-share-incident,
  .btn-resolved,
  .btn-danger,
  .btn-success,
  .btn-secondary,
  .share-action-tooltip,
  .btn-resolve-upload,
  .report-reason-option {
    transition: none;
  }

  .photo-zoom-trigger:hover .ba-photo-img {
    transform: none;
  }
}
</style>
