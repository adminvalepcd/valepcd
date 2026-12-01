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
      <div class="modal-card-body">
        <div class="modal-header">
          <div class="modal-header-title-group">
            <h2 id="incident-modal-title" class="modal-title">
              <template v-if="isIncidentResolved"><span aria-hidden="true">✅</span> Problema Urbano Corrigido</template>
              <template v-else>Detalhes da Ocorrência</template>
            </h2>
          </div>
          <div class="modal-header-actions">
            <div class="share-btn-tooltip-wrap is-header-share-wrap">
              <button
                type="button"
                class="btn-share-header"
                :disabled="!canShareIncident"
                aria-label="Compartilhar ocorrência"
                @click="handleShareIncident('header')"
              >
                <svg
                  class="share-icon-svg"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle cx="18" cy="5" r="3.2" fill="currentColor" stroke="none" />
                  <circle cx="6" cy="12" r="3.2" fill="currentColor" stroke="none" />
                  <circle cx="18" cy="19" r="3.2" fill="currentColor" stroke="none" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
                </svg>
              </button>
              <span
                class="share-action-tooltip is-bottom-tooltip"
                :class="{
                  'is-active': activeShareTarget === 'header' && Boolean(shareTooltipState),
                  'is-success': activeShareTarget === 'header' && (shareTooltipState === 'downloaded' || shareTooltipState === 'shared'),
                  'is-error': activeShareTarget === 'header' && shareTooltipState === 'error'
                }"
                role="status"
                aria-live="polite"
              >
                <template v-if="activeShareTarget === 'header' && shareTooltipState === 'generating'">Gerando imagem</template>
                <template v-else-if="activeShareTarget === 'header' && shareTooltipState === 'downloaded'"><span aria-hidden="true">✅</span> Imagem baixada!</template>
                <template v-else-if="activeShareTarget === 'header' && shareTooltipState === 'shared'"><span aria-hidden="true">✅</span> Imagem compartilhada!</template>
                <template v-else-if="activeShareTarget === 'header' && shareTooltipState === 'error'">Erro ao gerar imagem</template>
                <template v-else-if="isUnderReportReview">Compartilhamento indisponível durante a revisão</template>
                <template v-else>Compartilhar ocorrência</template>
              </span>
            </div>
            <button type="button" class="btn-close" @click="emit('close')" aria-label="Fechar">✕</button>
          </div>
        </div>

        <!-- Barra de Paginação quando houver ocorrências agrupadas neste endereço ou por possível duplicidade -->
        <div
          v-if="totalPages > 1"
          class="incident-pagination-bar"
          role="navigation"
          aria-label="Paginação de ocorrências agrupadas neste local"
        >
          <button
            type="button"
            class="btn-page-nav"
            :disabled="currentPageIndex === 0"
            aria-label="Ocorrência anterior"
            @click="prevPage"
          >
            <span aria-hidden="true">←</span> Anterior
          </button>

          <div class="pagination-center-info">
            <div class="pagination-pills" role="tablist" aria-label="Selecionar ocorrência">
              <template v-for="entry in visiblePaginationEntries" :key="entry.key">
                <span v-if="entry.type === 'ellipsis'" class="pagination-ellipsis" aria-hidden="true">…</span>
                <button
                  v-else
                  type="button"
                  role="tab"
                  :aria-selected="currentPageIndex === entry.index"
                  class="pagination-pill-btn"
                  :class="{
                    'is-active': currentPageIndex === entry.index,
                    'is-duplicate-pill': Boolean(entry.item?.possivel_duplicidade)
                  }"
                  @click="goToPage(entry.index)"
                >
                  <span>{{ entry.index + 1 }}</span>
                </button>
              </template>
            </div>
            <span class="pagination-status-text">
              Ocorrência {{ currentPageIndex + 1 }} de {{ totalPages }}
              <strong v-if="isCurrentDuplicate" class="tag-duplicate-rec">
                • Possível duplicidade
              </strong>
              <strong v-else-if="hasAnyDuplicateInGroup && currentPageIndex === 0" class="tag-primary-rec">
                • Principal
              </strong>
            </span>
          </div>

          <button
            type="button"
            class="btn-page-nav"
            :disabled="currentPageIndex >= totalPages - 1"
            aria-label="Próxima ocorrência"
            @click="nextPage"
          >
            Próxima <span aria-hidden="true">→</span>
          </button>
        </div>

        <!-- MODO RESOLVIDO: Comparativo ANTES e DEPOIS com datas destacadas -->
        <div v-if="isIncidentResolved" class="before-after-section">
          <div class="before-after-grid">
            <!-- Coluna ANTES -->
            <div class="ba-card ba-card-before">
              <div class="ba-card-header ba-header-before">
                <span class="ba-tag"><span aria-hidden="true">🚧</span> ANTES • Ocorrência</span>
              </div>

              <div class="ba-photo-stage">
                <img
                  v-if="currentPhoto"
                  :src="currentPhoto"
                  alt="Foto de antes: problema de mobilidade urbana registrado"
                  class="ba-photo-img is-clickable"
                  title="Clique para ampliar a foto do Antes"
                  @click="openExpandedPhoto(currentPhoto)"
                />
                <div v-else class="image-empty-placeholder">
                  <span><span aria-hidden="true">📷</span> Foto original indisponível</span>
                </div>
              </div>

              <div class="ba-date-highlight ba-date-before">
                <span class="ba-date-label"><span aria-hidden="true">📅</span> Data da ocorrência</span>
                <strong class="ba-date-value">{{ formattedDate || 'Não informada' }}</strong>
              </div>

              <p v-if="activeIncident.descricao" class="ba-desc-text">
                <strong>Relato inicial:</strong> {{ activeIncident.descricao }}
              </p>
            </div>

            <!-- Coluna DEPOIS -->
            <div class="ba-card ba-card-after">
              <div class="ba-card-header ba-header-after">
                <span class="ba-tag"><span aria-hidden="true">✅</span> DEPOIS • Resolução</span>
              </div>

              <div class="ba-photo-stage">
                <img
                  v-if="resolvedAfterPhoto"
                  :src="resolvedAfterPhoto"
                  alt="Foto de depois: problema de mobilidade urbana corrigido"
                  class="ba-photo-img is-clickable"
                  title="Clique para ampliar a foto do Depois"
                  @click="openExpandedPhoto(resolvedAfterPhoto)"
                />
                <div v-else class="image-empty-placeholder">
                  <span><span aria-hidden="true">📷</span> Foto da resolução indisponível</span>
                </div>
              </div>

              <div class="ba-date-highlight ba-date-after">
                <span class="ba-date-label"><span aria-hidden="true">✅</span> Data da resolução</span>
                <strong class="ba-date-value">{{ formattedResolutionDate || 'Confirmada' }}</strong>
              </div>

              <p v-if="activeIncident.descricao_resolucao" class="ba-desc-text">
                <strong>Correção realizada:</strong> {{ activeIncident.descricao_resolucao }}
              </p>
            </div>
          </div>

          <div class="modal-info-list ba-location-box">
            <div class="info-row">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="info-icon" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
              </svg>
              <div>
                <p class="info-label">Localização:</p>
                <p v-if="activeIncident.cidade" class="info-city"><span aria-hidden="true">📍</span> {{ activeIncident.cidade }}{{ activeIncident.estado ? ` - ${activeIncident.estado}` : '' }}</p>
                <p v-if="displayAddress" class="info-address">{{ displayAddress }}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- MODO PADRÃO (Ocorrência ainda não resolvida) -->
        <template v-else>
          <div class="modal-image-wrapper">
            <div
              class="photo-stage"
              :class="{ 'is-loading': isLoadingPhoto && !isUnderReportReview, 'is-under-report-review': isUnderReportReview }"
            >
              <!-- Ocorrência em revisão de denúncia: a foto não é renderizada até a moderação -->
              <div
                v-if="isUnderReportReview"
                class="image-report-review-placeholder"
              >
                <span class="report-review-seal">
                  <span aria-hidden="true">🚩</span>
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
                  <LoadingSpinner />
                  <span class="image-loading-text">Carregando foto...</span>
                </div>

                <img 
                  v-if="currentPhoto && !hasPhotoLoadError"
                  ref="photoImgRef"
                  :src="currentPhoto" 
                  alt="Foto da ocorrência com dados sensíveis ocultos" 
                  class="incident-image is-clickable"
                  :class="{ 'is-hidden-while-loading': isLoadingPhoto }"
                  title="Clique para ver em tamanho original"
                  @load="handlePhotoLoaded"
                  @error="handlePhotoError"
                  @click="!isLoadingPhoto && openExpandedPhoto(currentPhoto)"
                />

                <div v-else-if="!isLoadingPhoto" class="image-empty-placeholder">
                  <span><span aria-hidden="true">📷</span> Foto da ocorrência indisponível</span>
                </div>
              </template>

              <div
                v-if="verificationBadge"
                class="verification-photo-badge"
                :class="`is-${verificationBadge.type}`"
              >
                <span class="verification-badge-icon" aria-hidden="true">{{ verificationBadge.icon }}</span>
                <span class="verification-badge-text">{{ verificationBadge.label }}</span>
              </div>

              <button
                v-if="incidentPhotosList.length > 1 && !isUnderReportReview"
                type="button"
                class="btn-switch-photo-corner"
                :aria-label="`Foto ${currentPhotoIndex + 1}/${incidentPhotosList.length}: alternar foto`"
                :title="`Alternar entre as fotos da ocorrência (${currentPhotoIndex + 1}/${incidentPhotosList.length})`"
                @click.stop="toggleIncidentPhoto"
              >
                <span aria-hidden="true">📷</span>
                <span>Foto {{ currentPhotoIndex + 1 }}/{{ incidentPhotosList.length }}</span>
                <span aria-hidden="true">⇄</span>
              </button>

              <div
                v-if="isCurrentDuplicate"
                class="photo-duplicity-badge"
              >
                <span><span aria-hidden="true">⚠️</span> {{ activeIncident.rotulo_duplicidade || 'Possível duplicidade' }}</span>
              </div>

              <div
                v-if="isResolutionPending && !isUnderReportReview"
                class="photo-resolution-watermark"
              >
                <span class="photo-resolution-watermark-stamp">Em revisão de resolução</span>
              </div>
            </div>
            <p v-if="isUnderReportReview" class="privacy-note">
              Esta ocorrência foi reportada pela comunidade e está em revisão. Ela continua no mapa, mas a foto fica oculta até a decisão da moderação.
            </p>
            <p v-else class="privacy-note">
              Áreas sensíveis (placas e rostos) foram ocultadas automaticamente por IA. Se seu rosto apareceu, <button type="button" class="btn-link-report" @click="handleOpenReport">reporte a ocorrência</button>.
            </p>
          </div>

          <div class="modal-info-list">
            <div v-if="activeIncident.descricao" class="info-row">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="info-icon" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
              </svg>
              <div>
                <p class="info-label">Breve descrição:</p>
                <p class="info-val">{{ activeIncident.descricao }}</p>
              </div>
            </div>

            <div class="info-row">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="info-icon" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
              </svg>
              <div>
                <p class="info-label">Data e Hora:</p>
                <p class="info-val">{{ formattedDate }}</p>
              </div>
            </div>
            
            <div class="info-row">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="info-icon" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
              </svg>
              <div>
                <p class="info-label">Localização:</p>
                <p v-if="activeIncident.cidade" class="info-city"><span aria-hidden="true">📍</span> {{ activeIncident.cidade }}{{ activeIncident.estado ? ` - ${activeIncident.estado}` : '' }}</p>
                <p v-if="displayAddress" class="info-address">{{ displayAddress }}</p>
              </div>
            </div>
          </div>
        </template>

        <!-- Visualização da foto em tamanho original acima do modal -->
        <div 
          v-if="isPhotoExpanded && expandedPhotoUrl && !isUnderReportReview" 
          class="photo-expanded-overlay" 
          title="Clique para fechar"
          @click.stop="isPhotoExpanded = false"
        >
          <div class="photo-expanded-stage">
            <img 
              :src="expandedPhotoUrl" 
              alt="Foto em tamanho original" 
              class="photo-expanded-img" 
            />
            <button
              v-if="incidentPhotosList.length > 1 && !isIncidentResolved"
              type="button"
              class="btn-switch-photo-corner"
              :aria-label="`Foto ${currentPhotoIndex + 1}/${incidentPhotosList.length}: alternar foto`"
              :title="`Alternar entre as fotos da ocorrência (${currentPhotoIndex + 1}/${incidentPhotosList.length})`"
              @click.stop="toggleIncidentPhoto"
            >
              <span aria-hidden="true">📷</span>
              <span>Foto {{ currentPhotoIndex + 1 }}/{{ incidentPhotosList.length }}</span>
              <span aria-hidden="true">⇄</span>
            </button>
            <div
              v-if="isResolutionPending && !isIncidentResolved"
              class="photo-resolution-watermark"
            >
              <span class="photo-resolution-watermark-stamp">Em revisão de resolução</span>
            </div>
          </div>
        </div>

        <!-- "Me avise quando resolver" (somente Mobilidade urbana ainda não resolvida) -->
        <div v-if="canOfferResolutionAlert" class="resolution-alert-slot">
          <MulteiResolutionAlertSignup :key="activeIncident.id" :ocorrencia-id="activeIncident.id" />
        </div>

        <div class="modal-footer" :class="{ 'is-resolved-footer': isIncidentResolved }">
          <div class="modal-footer-actions">
            <button
              v-if="!isIncidentResolved && !isUnderReportReview"
              type="button"
              class="btn-report"
              @click="handleOpenReport"
            >
              <span aria-hidden="true">🚩</span> Reportar Ocorrência
            </button>
            <div class="share-btn-tooltip-wrap is-footer-share-wrap">
              <button
                type="button"
                class="btn-share-incident"
                :disabled="!canShareIncident"
                @click="handleShareIncident('footer')"
              >
                <svg
                  class="share-icon-svg"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle cx="18" cy="5" r="3.2" fill="currentColor" stroke="none" />
                  <circle cx="6" cy="12" r="3.2" fill="currentColor" stroke="none" />
                  <circle cx="18" cy="19" r="3.2" fill="currentColor" stroke="none" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
                </svg>
                <span>{{ isSharingIncident && activeShareTarget === 'footer' ? 'Gerando imagem' : 'Compartilhar' }}</span>
              </button>
              <span
                class="share-action-tooltip is-top-tooltip"
                :class="{
                  'is-active': activeShareTarget === 'footer' && (shareTooltipState === 'downloaded' || shareTooltipState === 'shared' || shareTooltipState === 'error'),
                  'is-success': shareTooltipState === 'downloaded' || shareTooltipState === 'shared',
                  'is-error': shareTooltipState === 'error'
                }"
                role="status"
                aria-live="polite"
              >
                <template v-if="activeShareTarget === 'footer' && shareTooltipState === 'downloaded'"><span aria-hidden="true">✅</span> Imagem baixada!</template>
                <template v-else-if="activeShareTarget === 'footer' && shareTooltipState === 'shared'"><span aria-hidden="true">✅</span> Imagem compartilhada!</template>
                <template v-else-if="activeShareTarget === 'footer' && shareTooltipState === 'error'">Erro ao gerar imagem</template>
              </span>
            </div>
            <button
              v-if="!isIncidentResolved && activeIncident.natureza === 'urbana' && !isResolutionPending"
              type="button"
              class="btn btn-primary btn-resolved"
              @click="handleOpenResolve"
            >
              Marcar como resolvido
            </button>
          </div>
        </div>
      </div>

      <!-- Câmera ao vivo para foto de Problema Resolvido -->
      <MulteiCameraCapture
        v-if="showResolveCamera"
        @photo-taken="handleResolvePhotoTaken"
        @cancel="showResolveCamera = false"
      />

      <!-- Diálogo / Modal de Problema Resolvido (Mobilidade Urbana) -->
      <div v-if="isResolveModalOpen" class="report-overlay" @click.stop>
        <div class="report-card">
          <div class="report-header">
            <h3 class="resolve-title">Informar Problema Resolvido</h3>
            <button
              type="button"
              class="btn-close"
              aria-label="Fechar"
              @click="handleCancelResolve"
              :disabled="isSubmittingResolve || isProcessingResolvePhoto"
            >✕</button>
          </div>

          <div v-if="resolveSuccess" class="report-success-state" role="status">
            <span class="report-success-icon" aria-hidden="true">✅</span>
            <h4 class="report-success-title">Registro Enviado!</h4>
            <p class="report-success-desc">
              A foto e a descrição foram registradas para análise e atualização da ocorrência.
            </p>
          </div>

          <div v-else class="report-form">
            <p class="report-hint">
              Envie uma foto atualizada do local e uma breve descrição demonstrando que o problema de mobilidade urbana foi solucionado.
            </p>

            <!-- Seleção / Preview da Foto de Resolução -->
            <div class="resolve-photo-section">
              <div v-if="isProcessingResolvePhoto" class="resolve-photo-loading">
                <LoadingSpinner />
                <span>Aplicando camada de privacidade na foto...</span>
              </div>

              <div v-else-if="resolvedPhotoWebp" class="resolve-photo-preview-wrap">
                <img :src="resolvedPhotoWebp" alt="Foto do problema resolvido" class="resolve-photo-preview" />
                <button
                  type="button"
                  class="btn-change-resolve-photo"
                  :disabled="isSubmittingResolve"
                  @click="handleClearResolvePhoto"
                >
                  Trocar foto
                </button>
              </div>

              <div v-else class="resolve-upload-buttons">
                <button
                  type="button"
                  class="btn-resolve-upload"
                  @click="showResolveCamera = true"
                >
                  <span aria-hidden="true">📷</span>
                  <span>Tirar Foto</span>
                </button>
                <button
                  type="button"
                  class="btn-resolve-upload"
                  @click="resolveGalleryInputRef?.click()"
                >
                  <span aria-hidden="true">🖼️</span>
                  <span>Escolher da Galeria</span>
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
                <span class="resolve-desc-counter" :class="{ 'is-limit': resolveDescription.length >= 300 }">
                  {{ resolveDescription.trim().length }}/300
                </span>
              </div>
              <textarea
                id="resolve-desc-textarea"
                v-model="resolveDescription"
                minlength="10"
                maxlength="300"
                class="resolve-textarea"
                rows="3"
                placeholder="Ex: A prefeitura realizou o reparo da calçada e desobstruiu a passagem de pedestres..."
                :disabled="isSubmittingResolve || isProcessingResolvePhoto"
              ></textarea>
            </div>

            <p v-if="resolveError" class="report-error-msg" role="alert">{{ resolveError }}</p>

            <div class="report-actions">
              <button
                type="button"
                class="btn btn-secondary"
                @click="handleCancelResolve"
                :disabled="isSubmittingResolve || isProcessingResolvePhoto"
              >
                Cancelar
              </button>
              <button
                type="button"
                class="btn btn-success"
                @click="handleSubmitResolve"
                :disabled="!canSubmitResolve || isSubmittingResolve || isProcessingResolvePhoto"
              >
                <span v-if="isSubmittingResolve">Enviando...</span>
                <span v-else>Confirmar Resolução</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Diálogo / Modal de Reportar Ocorrência -->
      <div v-if="isReportModalOpen" class="report-overlay" @click.stop>
        <div class="report-card" role="group" aria-labelledby="report-dialog-title">
          <div class="report-header">
            <h3 id="report-dialog-title" class="report-title">Reportar Ocorrência</h3>
            <button 
              type="button" 
              class="btn-close" 
              aria-label="Fechar"
              @click="handleCancelReport" 
              :disabled="isSubmittingReport"
            >✕</button>
          </div>

          <div v-if="reportSuccess" class="report-success-state" role="status">
            <span class="report-success-icon" aria-hidden="true">✅</span>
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
            <button type="button" class="btn btn-secondary report-success-close" @click="handleCancelReport">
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
                :placeholder="isAddressReportSelected ? 'Ex: o endereço correto é Rua das Flores, Centro.' : 'Ex: a foto não corresponde ao endereço informado.'"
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
                @click="handleCancelReport"
                :disabled="isSubmittingReport"
              >
                Cancelar
              </button>
              <button
                type="submit"
                class="btn btn-danger"
                :disabled="isSubmittingReport"
              >
                <span v-if="isSubmittingReport">Enviando...</span>
                <span v-else>Enviar para revisão</span>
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
  fetchIncidentImageAsBase64,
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
import { useModalAccessibility } from '../../composables/useModalAccessibility';
import LoadingSpinner from './LoadingSpinner.vue';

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

const emit = defineEmits(['close', 'incidentReported']);

const modalCardRef = ref(null);
const resolveGalleryInputRef = ref(null);
const photoImgRef = ref(null);
const config = useRuntimeConfig();
// Análise por IA feita no servidor (/api/multei/ia): a chave do Gemini não fica no navegador
const geminiClient = initializeGeminiClient();

const currentPageIndex = ref(Number(props.incident?.initialPageIndex) || 0);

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

const isCurrentDuplicate = computed(() => {
  return Boolean(activeIncident.value?.possivel_duplicidade);
});

const hasAnyDuplicateInGroup = computed(() => {
  return groupItems.value.some((item) => Boolean(item?.possivel_duplicidade));
});

const visiblePaginationEntries = computed(() => {
  const list = groupItems.value;
  const total = list.length;
  const current = currentPageIndex.value;

  if (total <= 4) {
    return list.map((item, index) => ({
      type: 'page',
      key: `page-${item?.id || index}`,
      index,
      item
    }));
  }

  const indices = new Set([0, total - 1, current]);
  if (current <= 1) {
    indices.add(1);
    indices.add(2);
  } else if (current >= total - 2) {
    indices.add(total - 2);
    indices.add(total - 3);
  }

  const sortedIndices = Array.from(indices)
    .filter((i) => i >= 0 && i < total)
    .sort((a, b) => a - b);

  const entries = [];
  for (let k = 0; k < sortedIndices.length; k++) {
    const idx = sortedIndices[k];
    if (k > 0 && idx - sortedIndices[k - 1] > 1) {
      entries.push({
        type: 'ellipsis',
        key: `ellipsis-${sortedIndices[k - 1]}-${idx}`
      });
    }
    entries.push({
      type: 'page',
      key: `page-${list[idx]?.id || idx}`,
      index: idx,
      item: list[idx]
    });
  }
  return entries;
});

const goToPage = (idx) => {
  if (idx < 0 || idx >= totalPages.value || idx === currentPageIndex.value) return;
  currentPageIndex.value = idx;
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
const addressText = ref('');
const isResolving = ref(false);

const isIncidentResolved = computed(() =>
  Boolean(
    activeIncident.value?.resolvido === true ||
      String(activeIncident.value?.resolvido).toLowerCase() === 'true' ||
      String(activeIncident.value?.status_resolucao || '').toLowerCase() === 'resolvido' ||
      (activeIncident.value?.foto_resolucao &&
        String(activeIncident.value?.status_resolucao || '').toLowerCase() !== 'em_validacao')
  )
);

// IDs reportados nesta sessão do modal (aplica o estado "Em revisão de denúncia" imediatamente)
const locallyFlaggedIds = ref([]);

const isUnderReportReview = computed(() => {
  const inc = activeIncident.value;
  if (!inc) return false;
  return isIncidentUnderReportReview(inc) || (Boolean(inc.id) && locallyFlaggedIds.value.includes(inc.id));
});

// "Me avise quando resolver": Mobilidade urbana, visível no mapa e ainda não resolvida
const canOfferResolutionAlert = computed(() => {
  const inc = activeIncident.value;
  if (!inc?.id || inc.natureza !== 'urbana' || isIncidentResolved.value) return false;
  return !(inc.ativo === false || String(inc.ativo).toLowerCase() === 'false');
});

const openExpandedPhoto = (src) => {
  if (!src || isUnderReportReview.value) return;
  expandedPhotoUrl.value = src;
  isPhotoExpanded.value = true;
};

const verificationBadge = computed(() => {
  if (activeIncident.value?.natureza === 'urbana') {
    return {
      type: 'urbana',
      icon: '🚧',
      label: 'Mobilidade urbana'
    };
  }
  const type = normalizeVerificacao(activeIncident.value?.verificacao ?? activeIncident.value?.verification);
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
  return null;
});

const cleanStreetAndNeighborhood = (rawAddress, city, state) => {
  if (!rawAddress || typeof rawAddress !== 'string') return '';
  let addr = rawAddress.trim();
  if (addr.startsWith('Lat:')) return '';

  // Remove ', Brasil' no final
  addr = addr.replace(/,\s*Brasil\s*$/i, '');
  // Remove CEP (ex: 30140-071)
  addr = addr.replace(/,?\s*\d{5}-?\d{3}\s*/g, '');

  // Se tiver a cidade do incident, remove a cidade e tudo o que vier após ela
  if (city) {
    const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const cityRegex = new RegExp(`[,–-]\\s*${escapedCity}.*$`, 'i');
    if (cityRegex.test(addr)) {
      addr = addr.replace(cityRegex, '');
    }
  }

  // Se ainda tiver UF no final (ex: ' - MG' ou ', MG')
  addr = addr.replace(/[,–-]\s*[A-Z]{2}\s*$/i, '');

  // Limpeza final de vírgulas, hífens ou traços residuais no final
  addr = addr.replace(/[,–-\s]+$/, '').trim();

  // Se o resultado for idêntico à própria cidade, não repete
  if (city && addr.toLowerCase() === city.toLowerCase()) {
    return '';
  }

  return addr;
};

const formatDateTimeValue = (rawVal) => {
  if (!rawVal) return '';
  const d = new Date(rawVal);
  if (isNaN(d.getTime())) return String(rawVal);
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

const displayAddress = computed(() => {
  if (!addressText.value) return '';
  const city = activeIncident.value?.cidade || '';
  const state = activeIncident.value?.estado || '';
  return cleanStreetAndNeighborhood(addressText.value, city, state);
});

const isReportModalOpen = ref(false);
const reportReasonCode = ref('');
const reportDetails = ref('');
const isSubmittingReport = ref(false);
const reportError = ref('');
const reportSuccess = ref(false);
const reportWasFlagged = ref(false);
const lastReportWasAddress = ref(false);
const isAddressReportSelected = computed(() => reportReasonCode.value === 'endereco_incorreto');
let reportOverlayCloseTimer = null;

// "Ocorrência duplicada" só é oferecida quando o próprio registro foi marcado como possível duplicidade
const reportReasonOptions = computed(() =>
  REPORT_REASON_PRESETS.filter((option) => option.code !== 'duplicada' || isCurrentDuplicate.value)
);

const isReportDetailsRequired = computed(() => reportReasonCode.value === 'outro');

const isResolveModalOpen = ref(false);
const showResolveCamera = ref(false);
const isProcessingResolvePhoto = ref(false);
const resolvedPhotoWebp = ref('');
const resolveDescription = ref('');
const isSubmittingResolve = ref(false);
const resolveError = ref('');
const resolveSuccess = ref(false);
const localMarkedResolved = ref(false);

const isResolutionPending = computed(() => {
  if (isIncidentResolved.value) return false;
  return Boolean(
    localMarkedResolved.value ||
    activeIncident.value?.resolvido_em_validacao === true ||
    activeIncident.value?.status_resolucao === 'em_validacao'
  );
});

const canSubmitResolve = computed(() => {
  return Boolean(resolvedPhotoWebp.value) && resolveDescription.value.trim().length > 0;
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
  const photos = incidentPhotosList.value;
  const safeIndex = Math.min(Math.max(0, currentPhotoIndex.value), Math.max(0, photos.length - 1));
  const nextPhoto = photos[safeIndex] || activeIncident.value?.fotoUrl || activeIncident.value?.maskedImageUrl || '';
  const nextResolvedPhoto = activeIncident.value?.foto_resolucao || '';
  hasPhotoLoadError.value = false;

  if (nextResolvedPhoto) {
    getCachedIncidentImageUrl(nextResolvedPhoto)
      .then((url) => {
        resolvedAfterPhoto.value = url;
      })
      .catch(() => {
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
  const cachedOrDirectUrl = await getCachedIncidentImageUrl(nextPhoto);
  currentPhoto.value = cachedOrDirectUrl;

  await nextTick();
  // Se a imagem já estiver em cache no navegador (ou for blob:/base64), libera imediatamente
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
  }
};

const resolveAddress = async () => {
  const inc = activeIncident.value;
  if (!inc) return;
  if (inc.description && 
      inc.description !== 'Infração registrada' && 
      !inc.description.startsWith('Veículo') &&
      !inc.description.startsWith('Infração')) {
    addressText.value = inc.description;
  } else {
    addressText.value = '';
  }
  isResolving.value = true;
  try {
    addressText.value = await getAddressFromCoords(inc.latitude, inc.longitude);
  } catch {
    if (!addressText.value) {
      addressText.value = `Lat: ${Number(inc.latitude).toFixed(5)}, Lng: ${Number(inc.longitude).toFixed(5)}`;
    }
  } finally {
    isResolving.value = false;
  }
};

const clearReportOverlayTimer = () => {
  if (reportOverlayCloseTimer) {
    clearTimeout(reportOverlayCloseTimer);
    reportOverlayCloseTimer = null;
  }
};

const handleOpenReport = () => {
  if (isUnderReportReview.value) return;
  clearReportOverlayTimer();
  isReportModalOpen.value = true;
  reportReasonCode.value = isCurrentDuplicate.value ? 'duplicada' : '';
  reportDetails.value = '';
  reportError.value = '';
  reportSuccess.value = false;
  reportWasFlagged.value = false;
};

const handleCancelReport = () => {
  if (isSubmittingReport.value) {
    return;
  }
  clearReportOverlayTimer();
  isReportModalOpen.value = false;
};

const handleOpenResolve = () => {
  if (isResolutionPending.value) return;
  isResolveModalOpen.value = true;
  resolvedPhotoWebp.value = '';
  resolveDescription.value = '';
  resolveError.value = '';
  resolveSuccess.value = false;
};

const handleCancelResolve = () => {
  if (!isSubmittingResolve.value && !isProcessingResolvePhoto.value) {
    isResolveModalOpen.value = false;
  }
};

const handleClearResolvePhoto = () => {
  resolvedPhotoWebp.value = '';
  resolveError.value = '';
};

const processResolvePhoto = async (file) => {
  isProcessingResolvePhoto.value = true;
  resolveError.value = '';
  try {
    const optimizedBase64 = await prepareImageForGemini(file);
    let plates = [];
    let faces = [];

    if (geminiClient) {
      const analysis = await analyzeIncidentImage(geminiClient, optimizedBase64, 'urbana');
      if (!analysis.apiError) {
        if (analysis.isAiGenerated) {
          resolveError.value =
            analysis.rejectionReason ||
            'Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.';
          return;
        }
        if (!analysis.isAppropriate) {
          resolveError.value = 'foto inapropriada';
          return;
        }
        if (analysis.isUrbanEnvironment === false) {
          resolveError.value = analysis.rejectionReason || 'A foto enviada não parece mostrar uma calçada, via pública ou ambiente urbano.';
          return;
        }
        plates = analysis.plates || [];
        faces = analysis.faces || [];
      }
    }

    const finalWebp = await blurSensitiveContentAndCompress(optimizedBase64, plates, faces);
    resolvedPhotoWebp.value = finalWebp;
  } catch (err) {
    console.error('Erro ao processar foto de resolução:', err);
    resolveError.value = 'Não foi possível processar a foto selecionada. Tente outra imagem.';
  } finally {
    isProcessingResolvePhoto.value = false;
  }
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

const markIncidentAsPendingValidation = () => {
  localMarkedResolved.value = true;
  if (activeIncident.value && typeof activeIncident.value === 'object') {
    activeIncident.value.resolvido_em_validacao = true;
    activeIncident.value.status_resolucao = 'em_validacao';
  }
};

const handleSubmitResolve = async () => {
  if (isResolutionPending.value) return;
  if (!resolvedPhotoWebp.value) {
    resolveError.value = 'Por favor, adicione uma foto mostrando que o problema foi resolvido.';
    return;
  }
  if (!resolveDescription.value.trim()) {
    resolveError.value = 'Por favor, preencha uma breve descrição.';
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
      descricao: resolveDescription.value.trim().slice(0, 300),
      incident: targetIncident
    });

    markIncidentAsPendingValidation();
    resolveSuccess.value = true;
    setTimeout(() => {
      isResolveModalOpen.value = false;
    }, 1800);
  } catch (err) {
    if (err?.code === 'ALREADY_IN_VALIDATION') {
      markIncidentAsPendingValidation();
      resolveError.value = 'Esta ocorrência já foi sinalizada como resolvida e está sob validação.';
      setTimeout(() => {
        isResolveModalOpen.value = false;
      }, 1800);
      return;
    }
    console.error('Erro ao salvar resolução no Firebase:', err);
    resolveError.value = 'Não foi possível enviar o registro no momento. Tente novamente.';
  } finally {
    isSubmittingResolve.value = false;
  }
};

const REPORT_USER_FACING_ERROR_CODES = ['ALREADY_REPORTED', 'REPORT_RATE_LIMITED', 'INVALID_REPORT_REASON'];

const handleSubmitReport = async () => {
  if (isSubmittingReport.value) {
    return;
  }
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
      // Objeto atualizado (mesmo id) para o pai substituir no lugar, sem remover do mapa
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
    clearReportOverlayTimer();
    reportOverlayCloseTimer = setTimeout(() => {
      reportOverlayCloseTimer = null;
      isReportModalOpen.value = false;
    }, 4000);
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
const activeShareTarget = ref('');
const shareTooltipState = ref('');
let shareFeedbackTimer = null;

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

/**
 * Tenta compartilhar o arquivo pela Web Share API (Nível 2 com arquivos). Se o navegador não suportar
 * arquivos, faz o download como antes. Retorna 'shared' | 'downloaded' | 'cancelled'.
 */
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
      // Usuário cancelou a folha de compartilhamento: não exibe erro nem baixa o arquivo
      if (shareErr?.name === 'AbortError') {
        return 'cancelled';
      }
      // Ex.: NotAllowedError (ativação do usuário expirou durante a geração) → recorre ao download
    }
  }

  downloadGeneratedCardFile(file);
  return 'downloaded';
};

const handleShareIncident = async (target = 'header') => {
  if (!canShareIncident.value) return;
  const inc = activeIncident.value;
  const primaryPhoto = currentPhoto.value || inc?.fotoUrl || inc?.maskedImageUrl || '';
  if (!primaryPhoto) return;

  const clickStartedAt = Date.now();
  isSharingIncident.value = true;
  activeShareTarget.value = target === 'footer' ? 'footer' : 'header';
  shareTooltipState.value = 'generating';
  clearShareTooltipTimers();

  try {
    const resolvedPhoto = isIncidentResolved.value
      ? (resolvedAfterPhoto.value || inc?.foto_resolucao || '')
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
      activeShareTarget.value = '';
      return;
    }

    const elapsed = Date.now() - clickStartedAt;
    const minGeneratingMs = target === 'header' ? 600 : 250;
    const waitMs = outcome === 'shared' ? 0 : Math.max(0, minGeneratingMs - elapsed);
    shareFeedbackTimer = setTimeout(() => {
      isSharingIncident.value = false;
      shareTooltipState.value = outcome; // 'shared' | 'downloaded'
      shareFeedbackTimer = setTimeout(() => {
        shareTooltipState.value = '';
        activeShareTarget.value = '';
      }, 3200);
    }, waitMs);
  } catch (err) {
    console.error('Erro ao compartilhar ocorrência:', err?.name || 'erro_desconhecido');
    isSharingIncident.value = false;
    shareTooltipState.value = 'error';
    shareFeedbackTimer = setTimeout(() => {
      shareTooltipState.value = '';
      activeShareTarget.value = '';
    }, 3200);
  }
};

const handleBackdropClick = () => {
  if (
    isSubmittingReport.value ||
    isSubmittingResolve.value ||
    isProcessingResolvePhoto.value
  ) {
    return;
  }
  emit('close');
};

onUnmounted(() => {
  clearShareTooltipTimers();
  clearReportOverlayTimer();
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

onMounted(() => {
  resolveAddress();
  loadPhotoIfNeeded();
});

watch(() => props.incident, (newInc) => {
  currentPageIndex.value = Number(newInc?.initialPageIndex) || 0;
  currentPhotoIndex.value = 0;
  isPhotoExpanded.value = false;
  localMarkedResolved.value = false;
  clearShareTooltipTimers();
  shareTooltipState.value = '';
  activeShareTarget.value = '';
  resolveAddress();
  loadPhotoIfNeeded();
});

watch(currentPageIndex, () => {
  currentPhotoIndex.value = 0;
  isPhotoExpanded.value = false;
  localMarkedResolved.value = false;
  clearShareTooltipTimers();
  shareTooltipState.value = '';
  activeShareTarget.value = '';
  resolveAddress();
  loadPhotoIfNeeded();
});

watch(isUnderReportReview, (flagged) => {
  if (!flagged) return;
  isPhotoExpanded.value = false;
  expandedPhotoUrl.value = '';
  currentPhoto.value = '';
  isLoadingPhoto.value = false;
});
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 9999;
  overscroll-behavior: contain;
}

.modal-card {
  position: relative;
  background-color: var(--surface, #ffffff);
  color: var(--text, #1e293b);
  border-radius: var(--radius-lg, 20px);
  max-width: 520px;
  width: 100%;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2);
  border: 1px solid var(--border, rgba(0,0,0,0.1));
}

.modal-card-body {
  padding: 1.75rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  flex: 1 1 auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.modal-header-title-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.modal-title {
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--text, #0f172a);
}

.duplicity-alert-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  align-self: flex-start;
  padding: 0.25rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  background-color: #fef3c7;
  color: #92400e;
  border: 1px solid #f59e0b;
}

.incident-pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: nowrap;
  gap: 0.45rem;
  padding: 0.6rem 0.7rem;
  margin-bottom: 1rem;
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

.btn-page-nav {
  background-color: #ffffff;
  color: #334155;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.35rem 0.65rem;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  flex-shrink: 0;
}

.btn-page-nav:hover:not(:disabled) {
  background-color: #f1f5f9;
  border-color: #94a3b8;
}

.btn-page-nav:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pagination-center-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  min-width: 0;
  flex: 1 1 auto;
}

.pagination-pills {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  justify-content: center;
  gap: 0.3rem;
  white-space: nowrap;
}

.pagination-pill-btn {
  min-width: 26px;
  height: 26px;
  padding: 0 0.38rem;
  border-radius: 9999px;
  border: 1px solid #cbd5e1;
  background-color: #ffffff;
  color: #334155;
  font-size: 0.8125rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
  flex-shrink: 0;
}

.pagination-ellipsis {
  font-size: 0.82rem;
  font-weight: 700;
  color: #64748b;
  padding: 0 0.1rem;
  flex-shrink: 0;
}

.pagination-pill-btn.is-active {
  background-color: var(--primary, #86007D);
  border-color: var(--primary, #86007D);
  color: #ffffff;
}

.pagination-status-text {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #475569;
  text-align: center;
  white-space: nowrap;
}

@media (max-width: 520px) {
  .incident-pagination-bar {
    gap: 0.3rem;
    padding: 0.5rem 0.45rem;
  }

  .btn-page-nav {
    padding: 0.32rem 0.48rem;
    font-size: 0.8125rem;
  }

  .pagination-pills {
    gap: 0.2rem;
  }

  .pagination-pill-btn {
    min-width: 24px;
    height: 24px;
    padding: 0 0.3rem;
    font-size: 0.8125rem;
  }

  .pagination-status-text {
    font-size: 0.8125rem;
    white-space: normal;
  }
}

.btn-close {
  background: transparent;
  border: none;
  font-size: 1.25rem;
  cursor: pointer;
  color: var(--text-muted, #475466);
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
}

.btn-close:hover {
  background: rgba(0, 0, 0, 0.05);
}

.modal-image-wrapper {
  margin-bottom: 1.5rem;
  text-align: center;
}

.photo-stage {
  position: relative;
  min-height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f1f5f9;
  border-radius: var(--radius-md, 12px);
  overflow: hidden;
}

.verification-photo-badge {
  position: absolute;
  top: 0.7rem;
  left: 0.7rem;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.82rem;
  font-weight: 700;
  color: #ffffff;
  background-color: var(--primary, #86007D);
  backdrop-filter: blur(6px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.3);
  pointer-events: none;
  z-index: 5;
}

.verification-photo-badge.is-urbana {
  background-color: #ca8a04;
}

.btn-switch-photo-corner {
  position: absolute;
  top: 0.7rem;
  right: 0.7rem;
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
  border: 1.5px solid rgba(255, 255, 255, 0.45);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  cursor: pointer;
  z-index: 7;
  transition: transform 0.15s ease, background-color 0.15s ease;
}

.btn-switch-photo-corner:hover {
  background: var(--primary, #86007D);
  transform: translateY(-1px);
}

.btn-switch-photo-corner:active {
  transform: scale(0.97);
}

.photo-duplicity-badge {
  position: absolute;
  bottom: 0.7rem;
  right: 0.7rem;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.32rem 0.7rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: #78350f;
  background-color: rgba(254, 243, 199, 0.95);
  border: 1px solid #f59e0b;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.25);
  pointer-events: none;
  z-index: 5;
}

.verification-badge-icon {
  font-size: 1rem;
  line-height: 1;
}

.verification-badge-text {
  line-height: 1.1;
  letter-spacing: 0.01em;
}

.photo-resolution-watermark {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(15, 23, 42, 0.25);
  pointer-events: none;
  z-index: 6;
}

.photo-resolution-watermark-stamp {
  display: inline-block;
  padding: 0.55rem 1.25rem;
  background: rgba(134, 0, 125, 0.82);
  color: #ffffff;
  font-size: clamp(0.92rem, 2.4vw, 1.25rem);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  text-align: center;
  border: 2px solid rgba(255, 255, 255, 0.88);
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(4px);
  transform: rotate(-12deg);
  user-select: none;
}

.photo-expanded-stage {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md, 12px);
  overflow: hidden;
}

.image-loading-placeholder {
  width: 100%;
  min-height: 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(110deg, #f1f5f9 8%, #e2e8f0 18%, #f1f5f9 33%);
  background-size: 200% 100%;
  animation: photo-skeleton-shimmer 1.4s linear infinite;
  border-radius: var(--radius-md, 12px);
  gap: 0.75rem;
  padding: 2rem 1rem;
  z-index: 2;
}

@keyframes photo-skeleton-shimmer {
  to {
    background-position-x: -200%;
  }
}

.image-loading-text {
  font-size: 0.88rem;
  color: #334155;
  font-weight: 600;
}

.image-empty-placeholder {
  width: 100%;
  min-height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  border-radius: var(--radius-md, 12px);
  color: #64748b;
  font-size: 0.95rem;
}

.incident-image {
  width: 100%;
  max-height: 45vh;
  object-fit: scale-down;
  border-radius: var(--radius-md, 12px);
  background: #000;
  display: block;
  opacity: 1;
  transition: opacity 0.25s ease, transform 0.2s ease;
}

.incident-image.is-hidden-while-loading {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none;
}

.incident-image.is-clickable {
  cursor: zoom-in;
}

.incident-image.is-clickable:hover {
  opacity: 0.94;
}

.photo-expanded-overlay {
  position: fixed;
  inset: 0;
  z-index: 10050;
  background-color: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  cursor: zoom-out;
}

.photo-expanded-img {
  max-width: 95vw;
  max-height: 95vh;
  width: auto;
  height: auto;
  object-fit: scale-down;
  border-radius: var(--radius-md, 12px);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.75);
  cursor: zoom-out;
}

.privacy-note {
  font-size: 0.8125rem;
  color: var(--text-muted, #475466);
  margin-top: 0.5rem;
  line-height: 1.4;
}

.btn-link-report {
  background: none;
  border: none;
  padding: 0;
  margin: 0;
  color: var(--primary, #86007D);
  text-decoration: underline;
  cursor: pointer;
  font-weight: 600;
  font-size: inherit;
  font-family: inherit;
}

.btn-link-report:hover {
  color: #50004b;
}

.modal-info-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.info-row {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.info-icon {
  width: 1.25rem;
  height: 1.25rem;
  color: var(--primary, #86007D);
  flex-shrink: 0;
  margin-top: 0.2rem;
}

.info-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-muted, #475466);
}

.info-val {
  font-size: 1rem;
  color: var(--text, #1e293b);
  margin-top: 0.1rem;
}

.info-city {
  font-weight: 700;
  color: var(--primary, #86007D);
  font-size: 0.95rem;
  margin-top: 0.1rem;
  margin-bottom: 0.15rem;
}

.info-address {
  font-weight: 600;
  color: var(--text, #0f172a);
  font-size: 0.98rem;
  margin-top: 0.1rem;
  margin-bottom: 0.15rem;
  line-height: 1.4;
}

.info-coords {
  font-size: 0.82rem;
  color: var(--text-muted, #475466);
}

.modal-header-actions {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-shrink: 0;
}

.btn-share-header {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9999px;
  border: 1px solid rgba(134, 0, 125, 0.28);
  background: rgba(134, 0, 125, 0.08);
  color: var(--primary, #86007D);
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-share-header:hover:not(:disabled) {
  background: var(--primary, #86007D);
  color: #ffffff;
  transform: translateY(-1px);
}

.btn-share-header:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.share-icon-svg {
  width: 17px;
  height: 17px;
  flex-shrink: 0;
}

.share-btn-tooltip-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.share-action-tooltip {
  position: absolute;
  z-index: 40;
  white-space: nowrap;
  padding: 0.36rem 0.68rem;
  border-radius: 8px;
  font-size: 0.8125rem;
  font-weight: 700;
  background-color: #1e293b;
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.22);
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
}

.share-action-tooltip.is-bottom-tooltip {
  top: calc(100% + 7px);
  right: 0;
  transform: translateY(-4px);
}

.share-action-tooltip.is-top-tooltip {
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translate(-50%, 4px);
}

.share-action-tooltip.is-bottom-tooltip.is-active {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

@media (hover: hover) {
  .is-header-share-wrap:hover .share-action-tooltip {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
  }
}

.share-action-tooltip.is-top-tooltip.is-active {
  opacity: 1;
  visibility: visible;
  transform: translate(-50%, 0);
}

.share-action-tooltip.is-success {
  background-color: #50004b;
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.share-action-tooltip.is-error {
  background-color: #b91c1c;
  color: #ffffff;
}

.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.resolution-alert-slot {
  margin-bottom: 0.85rem;
}

.modal-footer-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.btn-share-incident {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  background: rgba(134, 0, 125, 0.08);
  color: var(--primary, #86007D);
  border: 1.5px solid rgba(134, 0, 125, 0.35);
  padding: 0.5rem 0.95rem;
  border-radius: 9999px;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-share-incident:hover:not(:disabled) {
  background: var(--primary, #86007D);
  color: #ffffff;
  border-color: var(--primary, #86007D);
}

.btn-share-incident:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-resolved {
  background-color: var(--primary, #86007D);
  color: #ffffff;
  border: none;
  padding: 0.65rem 1.25rem;
  border-radius: 9999px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  box-shadow: var(--shadow-sm, 0 2px 8px rgba(0, 0, 0, 0.08));
  transition: all 0.2s;
}

.btn-resolved:hover {
  background-color: var(--primary-hover, #6e0066);
  transform: translateY(-1px);
}

.btn-report {
  background: transparent;
  color: #dc2626;
  border: 1px solid rgba(220, 38, 38, 0.35);
  padding: 0.5rem 0.9rem;
  border-radius: 9999px;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-report:hover {
  background: #fee2e2;
  border-color: #dc2626;
}

.btn-danger {
  background: #dc2626;
  color: #ffffff;
  border: none;
  padding: 0.55rem 1.1rem;
  border-radius: 9999px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-danger:hover {
  background: #b91c1c;
}

.btn-danger:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-success {
  background: var(--primary, #86007D);
  color: #ffffff;
  border: none;
  padding: 0.55rem 1.1rem;
  border-radius: 9999px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-success:hover {
  background: var(--primary-hover, #6e0066);
}

.btn-success:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.report-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.85);
  backdrop-filter: blur(4px);
  border-radius: var(--radius-lg, 20px);
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  overflow-y: auto;
}

.report-card {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 440px;
  padding: 1.5rem;
  box-shadow: 0 15px 30px rgba(0, 0, 0, 0.25);
  max-height: 90%;
  overflow-y: auto;
}

.report-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.report-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: #dc2626;
}

.resolve-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--primary, #86007D);
}

.report-hint {
  font-size: 0.88rem;
  color: var(--text-muted, #475466);
  margin-bottom: 0.75rem;
  line-height: 1.4;
}

.resolve-photo-section {
  margin-bottom: 0.9rem;
}

.resolve-photo-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 1.5rem;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  font-size: 0.85rem;
  font-weight: 600;
  color: #475569;
}

.resolve-spinner {
  width: 1.75rem;
  height: 1.75rem;
  border: 3px solid #e2e8f0;
  border-top-color: var(--primary, #86007D);
  border-radius: 50%;
  animation: resolveSpin 0.8s linear infinite;
}

@keyframes resolveSpin {
  to {
    transform: rotate(360deg);
  }
}

.resolve-photo-preview-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.resolve-photo-preview {
  width: 100%;
  max-height: 190px;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
}

.btn-change-resolve-photo {
  background: transparent;
  border: 1px solid #cbd5e1;
  color: #475569;
  font-size: 0.8125rem;
  font-weight: 600;
  padding: 0.35rem 0.75rem;
  border-radius: 9999px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-change-resolve-photo:hover {
  background: #f1f5f9;
  color: #0f172a;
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
  width: 100%;
  font-family: inherit;
  gap: 0.4rem;
  padding: 0.7rem 0.75rem;
  background: #f8fafc;
  border: 1.5px dashed #cbd5e1;
  border-radius: 10px;
  color: #1e293b;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-resolve-upload:hover {
  border-color: var(--primary, #86007D);
  background: rgba(134, 0, 125, 0.04);
  color: var(--primary, #86007D);
}

.hidden-file-input {
  display: none;
}

.resolve-desc-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.resolve-desc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.resolve-desc-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-muted, #475466);
}

.resolve-desc-counter {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-muted, #475466);
}

.report-textarea {
  width: 100%;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.75rem;
  font-family: inherit;
  font-size: 0.9rem;
  color: #1e293b;
  resize: vertical;
  outline: none;
  transition: border-color 0.2s;
  box-sizing: border-box;
}

.report-textarea:focus {
  border-color: #dc2626;
  box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.15);
}

.resolve-textarea:focus {
  border-color: var(--primary, #86007D);
  box-shadow: 0 0 0 2px rgba(134, 0, 125, 0.12);
}

.report-error-msg {
  color: #dc2626;
  font-size: 0.8125rem;
  margin-top: 0.4rem;
}

.report-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1rem;
}

.report-success-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 1rem 0;
}

.report-success-icon {
  font-size: 3rem;
  margin-bottom: 0.5rem;
}

.report-success-title {
  font-size: 1.2rem;
  font-weight: 700;
  color: #15803d;
  margin-bottom: 0.35rem;
}

.report-success-desc {
  font-size: 0.9rem;
  color: #475569;
  line-height: 1.4;
}

/* Modo Resolvido: Comparativo Antes e Depois */
.modal-card.is-resolved-modal {
  max-width: 720px;
}

.before-after-section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 1.15rem;
}

.before-after-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

.ba-card {
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  overflow: hidden;
  background: var(--surface-alt, #f8fafc);
  border: 2px solid #cbd5e1;
}

.ba-card-before {
  border-color: #d97706;
}

.ba-card-after {
  border-color: #16a34a;
}

.ba-card-header {
  padding: 0.5rem 0.85rem;
  font-size: 0.8125rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.ba-header-before {
  background: #fef3c7;
  color: #92400e;
  border-bottom: 1.5px solid #f59e0b;
}

.ba-header-after {
  background: #dcfce7;
  color: #166534;
  border-bottom: 1.5px solid #22c55e;
}

.ba-photo-stage {
  width: 100%;
  height: 210px;
  background: #0f172a;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.ba-photo-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  cursor: zoom-in;
  transition: transform 0.2s ease;
}

.ba-photo-img:hover {
  transform: scale(1.02);
}

.ba-date-highlight {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.65rem 0.85rem;
  font-size: 0.84rem;
}

.ba-date-before {
  background: #fffbeb;
  color: #78350f;
  border-top: 1px solid #fde68a;
  border-bottom: 1px solid #fde68a;
}

.ba-date-after {
  background: #f0fdf4;
  color: #14532d;
  border-top: 1px solid #bbf7d0;
  border-bottom: 1px solid #bbf7d0;
}

.ba-date-label {
  font-size: 0.8125rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  opacity: 0.9;
}

.ba-date-value {
  font-size: 0.9rem;
  font-weight: 900;
}

.ba-desc-text {
  margin: 0;
  padding: 0.7rem 0.85rem;
  font-size: 0.85rem;
  line-height: 1.45;
  color: var(--text, #1e293b);
}

.ba-location-box {
  margin-bottom: 0;
}

.modal-footer.is-resolved-footer {
  justify-content: flex-end;
}

@media (max-width: 640px) {
  .before-after-grid {
    grid-template-columns: 1fr;
  }

  .ba-photo-stage {
    height: 190px;
  }
}

/* Ocorrência em revisão de denúncia: foto oculta + selo */
.image-report-review-placeholder {
  width: 100%;
  min-height: 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.85rem;
  padding: 2rem 1rem;
  background: repeating-linear-gradient(
    135deg,
    #f1f5f9,
    #f1f5f9 12px,
    #e2e8f0 12px,
    #e2e8f0 24px
  );
  border-radius: var(--radius-md, 12px);
  text-align: center;
}

.report-review-seal {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 1.25rem;
  background: rgba(154, 52, 18, 0.92);
  color: #ffffff;
  font-size: clamp(0.92rem, 2.4vw, 1.2rem);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  border: 2px solid rgba(255, 255, 255, 0.9);
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  transform: rotate(-6deg);
}

.report-review-placeholder-text {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: #334155;
}

/* Formulário de reportar ocorrência */
.report-reason-fieldset {
  border: none;
  margin: 0 0 0.85rem;
  padding: 0;
  min-width: 0;
}

.report-reason-legend {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--text, #1e293b);
  margin-bottom: 0.5rem;
  padding: 0;
}

.report-reason-options {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.report-reason-option {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 0.55rem 0.7rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
  line-height: 1.35;
  color: #1e293b;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.report-reason-option:hover {
  border-color: #dc2626;
}

.report-reason-option.is-selected {
  border-color: #dc2626;
  background: #fef2f2;
}

.report-reason-radio {
  margin-top: 0.15rem;
  accent-color: #dc2626;
  flex-shrink: 0;
}

.report-reason-option:has(.report-reason-radio:focus-visible) {
  outline: 2px solid #dc2626;
  outline-offset: 2px;
}

.report-details-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.report-details-hint {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--text-muted, #475466);
}

.report-success-close {
  margin-top: 1rem;
}
</style>
