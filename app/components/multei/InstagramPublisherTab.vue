<template>
  <section
    v-show="active"
    class="ig-publisher-root"
    aria-labelledby="ig-publisher-heading"
  >
    <header class="ig-header-row">
      <div>
        <h2 id="ig-publisher-heading" class="panel-main-title ig-main-title">
          Publicações no Instagram
        </h2>
        <p class="ig-main-subtitle">
          Conta oficial fixa: <strong>@pcdvale</strong> (administração geral). Publique os registros diários por cidade ou gere relatórios institucionais por período no Feed, nos Stories ou em ambos.
        </p>
      </div>

      <!-- WAI-ARIA Tabs completas (F22) -->
      <div class="ig-submode-switch" role="tablist" aria-label="Modos de publicação no Instagram">
        <button
          id="ig-tab-city_daily"
          ref="tabCityRef"
          type="button"
          role="tab"
          class="ig-submode-btn"
          :class="{ 'is-active': subMode === 'city_daily' }"
          :aria-selected="subMode === 'city_daily' ? 'true' : 'false'"
          aria-controls="ig-panel-city_daily"
          :tabindex="subMode === 'city_daily' ? 0 : -1"
          @click="switchSubMode('city_daily')"
          @keydown="onSubModeTabKeydown"
        >
          <PanelIcon name="map-pin" :size="15" />
          <span>Cidades de hoje</span>
          <span v-if="dailyDrafts.length > 0" class="ig-submode-badge tabular-nums">{{ dailyDrafts.length }}</span>
        </button>

        <button
          id="ig-tab-general_report"
          ref="tabReportRef"
          type="button"
          role="tab"
          class="ig-submode-btn"
          :class="{ 'is-active': subMode === 'general_report' }"
          :aria-selected="subMode === 'general_report' ? 'true' : 'false'"
          aria-controls="ig-panel-general_report"
          :tabindex="subMode === 'general_report' ? 0 : -1"
          @click="switchSubMode('general_report')"
          @keydown="onSubModeTabKeydown"
        >
          <PanelIcon name="bar-chart" :size="15" />
          <span>Relatório por período</span>
        </button>
      </div>
    </header>

    <!-- Aviso de virada do dia sem recarregamento forçado (F57) -->
    <div v-if="hasNewDayAvailable" class="concurrent-update-banner" role="status">
      <span>Um novo dia começou. Quando quiser, atualize para carregar os registros de hoje sem perder rascunhos em edição.</span>
      <div class="ig-inline-btn-group">
        <button type="button" class="ig-btn-secondary" @click="hasNewDayAvailable = false">
          Continuar aqui
        </button>
        <button type="button" class="ig-btn-solid" @click="reloadForNewDay">
          <PanelIcon name="refresh" :size="14" />
          <span>Carregar registros de hoje</span>
        </button>
      </div>
    </div>

    <!-- Banner de feedback de sucesso / erro com recuperação parcial de Stories (F24 / F54) -->
    <div
      v-if="feedbackBanner"
      ref="feedbackBannerRef"
      class="ig-feedback-banner"
      :class="feedbackBanner.type === 'success' ? 'is-success' : 'is-error'"
      :role="feedbackBanner.type === 'error' ? 'alert' : 'status'"
    >
      <div class="ig-feedback-content">
        <strong class="ig-feedback-title">
          <PanelIcon :name="feedbackBanner.type === 'success' ? 'check-circle' : 'alert-triangle'" :size="17" />
          <span>{{ feedbackBanner.title }}</span>
        </strong>
        <p>{{ feedbackBanner.message }}</p>
        <div v-if="feedbackBanner.permalink || feedbackBanner.retryStoriesScope" class="ig-feedback-actions">
          <a
            v-if="feedbackBanner.permalink"
            :href="feedbackBanner.permalink"
            target="_blank"
            rel="noopener noreferrer"
            class="ig-permalink-btn"
          >
            Abrir publicação no Instagram<NewWindowIcon />
          </a>
          <button
            v-if="feedbackBanner.retryStoriesScope"
            type="button"
            class="ig-btn-secondary"
            :disabled="isPublishing"
            @click="retryStoriesOnly(feedbackBanner.retryStoriesScope)"
          >
            <PanelIcon name="refresh" :size="14" />
            <span>{{ isPublishing ? publishStepLabel : 'Tentar apenas Stories' }}</span>
          </button>
        </div>
      </div>
      <button
        type="button"
        class="ig-feedback-close"
        aria-label="Fechar aviso"
        @click="feedbackBanner = null"
      >
        <PanelIcon name="close" :size="16" />
      </button>
    </div>

    <!-- ===================================================================== -->
    <!-- MODO 1: CIDADES DE HOJE (STEPPER EM 3 ETAPAS)                         -->
    <!-- ===================================================================== -->
    <div
      v-show="subMode === 'city_daily'"
      id="ig-panel-city_daily"
      role="tabpanel"
      aria-labelledby="ig-tab-city_daily"
      class="ig-daily-container"
    >
      <div class="ig-window-bar">
        <div class="ig-window-info">
          <span class="ig-live-dot" aria-hidden="true"></span>
          <span>
            Registros de hoje (<strong class="tabular-nums">{{ formatDateKeyBr(todayDateKey) }}</strong>), de
            <strong class="tabular-nums">00:00 até agora</strong> · ciclo diário encerrado às <strong class="tabular-nums">23:59</strong>.
          </span>
        </div>
        <button
          type="button"
          class="ig-btn-secondary"
          :disabled="isLoadingDaily"
          @click="loadDailyDrafts({ preserveUnsaved: false })"
        >
          <PanelIcon name="refresh" :size="14" />
          <span>{{ isLoadingDaily ? 'Atualizando...' : 'Atualizar cidades de hoje' }}</span>
        </button>
      </div>

      <!-- Skeleton de carregamento (F63) -->
      <div
        v-if="isLoadingDaily && dailyDrafts.length === 0"
        class="ig-skeleton-box"
        role="status"
        aria-label="Carregando cidades com registros hoje"
      >
        <div class="panel-skeleton-line is-title"></div>
        <div class="panel-skeleton-line is-item"></div>
        <div class="panel-skeleton-line is-item"></div>
        <p class="ig-empty-desc">Agrupando ocorrências válidas e correções aprovadas desde 00:00...</p>
      </div>

      <div v-else-if="dailyLoadError && dailyDrafts.length === 0" class="panel-load-error-banner" role="alert">
        <div class="panel-load-error-copy">
          <PanelIcon name="alert-triangle" :size="20" />
          <div>
            <strong>Não foi possível carregar as cidades de hoje</strong>
            <p>{{ dailyLoadError }}</p>
          </div>
        </div>
        <button type="button" class="btn-retry-load" :disabled="isLoadingDaily" @click="loadDailyDrafts()">
          <PanelIcon name="refresh" :size="15" />
          <span>Tentar novamente</span>
        </button>
      </div>

      <div v-else-if="dailyDrafts.length === 0" class="ig-empty-box">
        <span class="empty-icon" aria-hidden="true">
          <PanelIcon name="instagram" :size="22" />
        </span>
        <p class="ig-empty-title">Nenhuma ocorrência elegível registrada hoje até o momento</p>
        <p class="ig-empty-desc">
          Assim que entrarem ocorrências válidas ou correções aprovadas entre 00:00 e 23:59 de hoje, os rascunhos por cidade aparecerão automaticamente aqui.
        </p>
      </div>

      <div v-else class="ig-workspace-grid">
        <!-- Lista lateral de Cidades do Dia -->
        <aside class="ig-cities-sidebar" aria-label="Cidades com registros hoje">
          <h3 class="ig-sidebar-heading tabular-nums">Cidades hoje ({{ dailyDrafts.length }})</h3>
          <div class="ig-cities-list">
            <button
              v-for="draft in dailyDrafts"
              :key="draft.cityKey"
              type="button"
              class="ig-city-card"
              :class="{ 'is-selected': selectedCityKey === draft.cityKey }"
              :aria-current="selectedCityKey === draft.cityKey ? 'true' : undefined"
              @click="selectCityDraft(draft.cityKey)"
            >
              <div class="ig-city-card-top">
                <strong class="ig-city-name">{{ draft.cidade }} - {{ draft.estado }}</strong>
                <span
                  v-if="draft.publishedTodayPosts.length > 0"
                  class="ig-status-pill is-published tabular-nums"
                >
                  <PanelIcon name="check" :size="12" />
                  <span>Publicada ({{ draft.publishedTodayPosts.length }})</span>
                </span>
                <span v-else class="ig-status-pill is-pending tabular-nums">
                  Rascunho ({{ draft.selectedItems.length }})
                </span>
              </div>

              <div class="ig-city-counts tabular-nums">
                <span v-if="draft.resolvidosDia > 0" class="ig-count-chip is-green">
                  <PanelIcon name="check-circle" :size="12" />
                  <span>{{ draft.resolvidosDia }} resolvido(s)</span>
                </span>
                <span v-if="draft.transitoDia > 0" class="ig-count-chip is-purple">
                  <PanelIcon name="car" :size="12" />
                  <span>{{ draft.transitoDia }} trânsito</span>
                </span>
                <span v-if="draft.mobilidadeDia > 0" class="ig-count-chip is-amber">
                  <PanelIcon name="accessibility" :size="12" />
                  <span>{{ draft.mobilidadeDia }} mobilidade</span>
                </span>
              </div>

              <div v-if="draft.citySocial?.instagramPrefeitura" class="ig-city-saved-handle">
                @{{ draft.citySocial.instagramPrefeitura }}
              </div>
            </button>
          </div>
        </aside>

        <!-- Área principal do Rascunho da Cidade Selecionada -->
        <div v-if="activeCityDraft" class="ig-draft-editor">
          <!-- Histórico caso já tenha post publicado hoje nesta cidade -->
          <div
            v-if="activeCityDraft.publishedTodayPosts.length > 0"
            class="ig-published-today-box"
          >
            <strong class="ig-published-title">
              <PanelIcon name="check-circle" :size="16" />
              <span>Esta cidade já teve publicação realizada hoje em @pcdvale:</span>
            </strong>
            <ul class="ig-published-links">
              <li v-for="post in activeCityDraft.publishedTodayPosts" :key="post.id">
                <span class="tabular-nums">
                  {{ post.mode === 'city_story' ? 'Stories' : 'Feed' }} às
                  {{ formatTimeBr(post.publishedAt) }} ({{ post.itemIds.length }} arte(s)) —
                </span>
                <a :href="post.permalink" target="_blank" rel="noopener noreferrer">
                  Abrir no Instagram<NewWindowIcon />
                </a>
              </li>
            </ul>
          </div>

          <div v-if="curatedSlots.length === 0" class="ig-empty-box">
            <span class="empty-icon" aria-hidden="true">
              <PanelIcon name="check-circle" :size="22" />
            </span>
            <p class="ig-empty-title">Todas as ocorrências de hoje nesta cidade já foram publicadas</p>
            <p class="ig-empty-desc">
              Se entrarem novos registros até as 23:59, eles aparecerão aqui sem repetir fotos anteriores.
            </p>
          </div>

          <template v-else>
            <!-- Stepper de 3 etapas — Cidades de hoje -->
            <nav class="ig-stepper-nav" aria-label="Etapas da publicação diária por cidade">
              <ol class="ig-stepper">
                <li v-for="st in CITY_STEPS" :key="st.num" class="ig-step-item">
                  <button
                    type="button"
                    class="ig-step-btn"
                    :class="{ 'is-active': cityStep === st.num, 'is-done': cityStep > st.num }"
                    :aria-current="cityStep === st.num ? 'step' : undefined"
                    @click="setCityStep(st.num)"
                  >
                    <span class="ig-step-num tabular-nums" aria-hidden="true">
                      <PanelIcon v-if="cityStep > st.num" name="check" :size="13" />
                      <template v-else>{{ st.num }}</template>
                    </span>
                    <span class="ig-step-text">
                      <span class="ig-step-label">{{ st.label }}</span>
                      <span class="ig-step-meta tabular-nums">{{ cityStepMeta(st.num) }}</span>
                    </span>
                  </button>
                </li>
              </ol>
            </nav>

            <!-- ETAPA 1: Selecionar artes e conferir prévia -->
            <div v-show="cityStep === 1" class="ig-panel-card">
              <div class="ig-card-header-flex">
                <div>
                  <h3 class="ig-card-title tabular-nums">
                    1. Selecionar artes — {{ activeCityDraft.cidade }}/{{ activeCityDraft.estado }}
                    ({{ includedSlidesCount }} {{ includedSlidesCount === 1 ? 'arte' : 'slides' }})
                  </h3>
                  <p class="ig-card-helper">
                    Prioridade automática: até 3 resolvidos, 3 trânsito e 3 mobilidade urbana. Alterne entre <strong>Feed (4:5)</strong> e <strong>Stories (9:16)</strong> para conferir o enquadramento.
                  </p>
                </div>

                <div class="ig-header-actions">
                  <div class="ig-format-toggle" role="group" aria-label="Formato da prévia">
                    <button
                      type="button"
                      class="ig-format-btn"
                      :class="{ 'is-active': cityPreviewFormat === 'feed' }"
                      :aria-pressed="cityPreviewFormat === 'feed'"
                      @click="switchCityPreviewFormat('feed')"
                    >
                      <PanelIcon name="image" :size="14" />
                      <span>Feed (4:5)</span>
                    </button>
                    <button
                      type="button"
                      class="ig-format-btn"
                      :class="{ 'is-active': cityPreviewFormat === 'stories' }"
                      :aria-pressed="cityPreviewFormat === 'stories'"
                      @click="switchCityPreviewFormat('stories')"
                    >
                      <PanelIcon name="camera" :size="14" />
                      <span>Stories (9:16)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    class="ig-btn-secondary"
                    :disabled="isRenderingSlides || activeCityRenderedSlides.length === 0"
                    @click="downloadAllRenderedSlides"
                  >
                    <PanelIcon name="download" :size="14" />
                    <span class="tabular-nums">
                      Baixar {{ activeCityRenderedSlides.length }}
                      {{ cityPreviewFormat === 'stories' ? 'Story(ies)' : 'arte(s)' }}
                    </span>
                  </button>
                </div>
              </div>

              <!-- F70: aviso sobre permissão de múltiplos downloads -->
              <p v-if="multiDownloadNotice" class="ig-inline-info" role="status">
                <PanelIcon name="info" :size="15" />
                <span>{{ multiDownloadNotice }}</span>
              </p>

              <!-- F55: erro explícito de renderização do Canvas com Tentar novamente -->
              <div v-if="cityRenderError" class="panel-load-error-banner" role="alert">
                <div class="panel-load-error-copy">
                  <PanelIcon name="alert-triangle" :size="18" />
                  <div>
                    <strong>Erro ao gerar a prévia das artes</strong>
                    <p>{{ cityRenderError }}</p>
                  </div>
                </div>
                <button type="button" class="btn-retry-load" :disabled="isRenderingSlides" @click="renderActiveCitySlides">
                  <PanelIcon name="refresh" :size="14" />
                  <span>Tentar novamente</span>
                </button>
              </div>

              <details class="ig-optional-details">
                <summary class="ig-optional-summary">
                  <span>Personalizar rodapé roxo da arte (opcional)</span>
                  <PanelIcon name="chevron-down" :size="15" class="ig-optional-chevron" />
                </summary>
                <div class="ig-optional-body">
                  <div class="ig-field ig-city-footer-field">
                    <label for="ig-city-footer-url" class="ig-label">
                      Endereço exibido no rodapé roxo
                    </label>
                    <input
                      id="ig-city-footer-url"
                      v-model="cityFooterUrlInput"
                      type="text"
                      maxlength="90"
                      class="ig-input is-standalone"
                      placeholder="Ex.: www.valepcd.com.br/multei"
                      @input="handleCityFooterChanged"
                    />
                  </div>
                </div>
              </details>

              <div v-if="isRenderingSlides" class="ig-rendering-indicator" role="status">
                <span class="ig-mini-spinner" aria-hidden="true"></span>
                <span>
                  Gerando prévia em
                  {{ cityPreviewFormat === 'stories' ? 'Stories (9:16)' : 'Feed (4:5)' }}...
                </span>
              </div>

              <div class="ig-slides-grid">
                <article
                  v-for="(slot, idx) in curatedSlots"
                  :key="slot.item.id"
                  class="ig-slide-card"
                  :class="{ 'is-excluded': !slot.included, 'is-cover': getIncludedIndex(slot.item.id) === 0 }"
                >
                  <div
                    class="ig-slide-preview-wrap"
                    :class="{ 'is-story-ratio': cityPreviewFormat === 'stories' }"
                  >
                    <img
                      v-if="activeCityPreviewUrls[slot.item.id]"
                      :src="activeCityPreviewUrls[slot.item.id]"
                      :alt="`Prévia do slide ${idx + 1} em ${activeCityDraft.cidade}`"
                      class="ig-slide-img"
                    />
                    <img
                      v-else
                      :src="slot.item.photoUrl"
                      :alt="`Foto original da ocorrência em ${activeCityDraft.cidade}`"
                      class="ig-slide-img is-raw"
                    />

                    <span v-if="getIncludedIndex(slot.item.id) === 0" class="ig-cover-ribbon">
                      <PanelIcon name="star" :size="11" />
                      <span>{{ slot.item.category === 'resolvido' ? 'Capa transformação (1ª)' : 'Capa cidade (1ª)' }}</span>
                    </span>
                    <span v-else-if="slot.included" class="ig-order-ribbon tabular-nums">
                      Slide {{ getIncludedIndex(slot.item.id) + 1 }}/{{ includedSlidesCount }}
                    </span>
                    <span v-else class="ig-excluded-ribbon">
                      Removido do post
                    </span>
                  </div>

                  <div class="ig-slide-meta">
                    <div class="ig-slide-meta-top">
                      <span
                        class="ig-cat-tag"
                        :class="{
                          'is-green': slot.item.category === 'resolvido',
                          'is-purple': slot.item.category === 'transito',
                          'is-amber': slot.item.category === 'mobilidade'
                        }"
                      >
                        <PanelIcon
                          :name="slot.item.category === 'resolvido' ? 'check-circle' : slot.item.category === 'transito' ? 'car' : 'accessibility'"
                          :size="12"
                        />
                        <span>
                          {{
                            slot.item.category === 'resolvido'
                              ? 'Resolvido'
                              : slot.item.category === 'transito'
                                ? 'Trânsito'
                                : 'Mobilidade urbana'
                          }}
                        </span>
                      </span>

                      <div
                        v-if="slot.item.secondaryPhotoUrl"
                        class="ig-photo-choice-bar"
                        role="group"
                        :aria-label="`Escolher foto do slide ${idx + 1}`"
                      >
                        <button
                          type="button"
                          class="ig-photo-choice-btn"
                          :class="{ 'is-active': slot.selectedPhoto === 1 }"
                          :aria-pressed="slot.selectedPhoto === 1"
                          @click="selectSlotPhotoIndex(idx, 1)"
                        >
                          Foto 1
                        </button>
                        <button
                          type="button"
                          class="ig-photo-choice-btn"
                          :class="{ 'is-active': slot.selectedPhoto === 2 }"
                          :aria-pressed="slot.selectedPhoto === 2"
                          @click="selectSlotPhotoIndex(idx, 2)"
                        >
                          Foto 2
                        </button>
                      </div>
                    </div>

                    <p class="ig-slide-addr">
                      {{ [slot.item.rua, slot.item.bairro].filter(Boolean).join(' - ') || 'Endereço registrado' }}
                    </p>
                  </div>

                  <div class="ig-slide-controls">
                    <label class="ig-check-label">
                      <input
                        type="checkbox"
                        :checked="slot.included"
                        :disabled="slot.included && includedSlidesCount <= 1"
                        @change="toggleSlideIncluded(idx)"
                      />
                      <span>Incluir</span>
                    </label>

                    <button
                      type="button"
                      class="ig-mini-btn ig-crop-trigger-btn"
                      :class="{ 'is-cropped': hasCustomCrop(slot) }"
                      @click="openCropModal(idx)"
                    >
                      <PanelIcon name="crop" :size="13" />
                      <span>{{ hasCustomCrop(slot) ? 'Ajustado' : 'Recortar' }}</span>
                    </button>

                    <button
                      v-if="slot.included && getIncludedIndex(slot.item.id) !== 0"
                      type="button"
                      class="ig-mini-btn"
                      @click="promoteSlideToCover(idx)"
                    >
                      <PanelIcon name="star" :size="13" />
                      <span>1ª foto</span>
                    </button>

                    <!-- F57: seletor explícito de substitutas sem mutar pool original -->
                    <button
                      v-if="getSwapCandidatesForSlot(idx).length > 0"
                      type="button"
                      class="ig-mini-btn tabular-nums"
                      :aria-expanded="swapPickerSlotIdx === idx ? 'true' : 'false'"
                      @click="toggleSwapPicker(idx)"
                    >
                      <PanelIcon name="arrows-swap" :size="13" />
                      <span>Trocar ({{ getSwapCandidatesForSlot(idx).length }})</span>
                    </button>

                    <button
                      v-if="activeCityFilesMap[slot.item.id]"
                      type="button"
                      class="ig-mini-btn"
                      :aria-label="`Baixar arte do slide ${idx + 1} (${activeCityDraft.cidade})`"
                      @click="downloadSingleSlide(slot.item.id)"
                    >
                      <PanelIcon name="download" :size="13" />
                    </button>
                  </div>

                  <!-- Lista inline para escolher substituição (F57) -->
                  <div
                    v-if="swapPickerSlotIdx === idx"
                    class="ig-swap-picker"
                    role="region"
                    :aria-label="`Escolher ocorrência substituta para o slide ${idx + 1}`"
                  >
                    <div class="ig-swap-picker-head">
                      <span>Escolha outra ocorrência:</span>
                      <button
                        type="button"
                        class="ig-swap-close"
                        aria-label="Fechar opções de troca"
                        @click="swapPickerSlotIdx = null"
                      >
                        <PanelIcon name="close" :size="14" />
                      </button>
                    </div>
                    <ul class="ig-swap-list">
                      <li v-for="cand in getSwapCandidatesForSlot(idx)" :key="cand.id">
                        <button
                          type="button"
                          class="ig-swap-option-btn"
                          @click="replaceSlotWithCandidate(idx, cand)"
                        >
                          <img :src="cand.photoUrl" alt="" class="ig-swap-thumb" />
                          <span class="ig-swap-addr">
                            {{ [cand.rua, cand.bairro].filter(Boolean).join(' - ') || 'Endereço registrado' }}
                          </span>
                        </button>
                      </li>
                    </ul>
                  </div>
                </article>
              </div>

              <div class="ig-step-footer">
                <span></span>
                <button type="button" class="ig-btn-solid" @click="setCityStep(2)">
                  <span>Próxima etapa: Marcar poder público</span>
                  <PanelIcon name="arrow-right" :size="15" />
                </button>
              </div>
            </div>

            <!-- ETAPA 2: Marcar poder público local -->
            <div v-show="cityStep === 2" class="ig-panel-card">
              <div class="ig-card-header-flex">
                <div>
                  <h3 class="ig-card-title">
                    2. Marcar poder público de {{ activeCityDraft.cidade }}/{{ activeCityDraft.estado }}
                  </h3>
                  <p class="ig-card-helper">
                    Informe os perfis oficiais da prefeitura e do órgão de trânsito para mencionar e marcar na publicação de <strong>@pcdvale</strong> (opcional).
                  </p>
                </div>

                <span v-if="activeCityDraft.citySocial?.verificadoPorAdmin" class="ig-saved-badge">
                  <PanelIcon name="check" :size="13" />
                  <span>Perfis salvos</span>
                </span>
              </div>

              <div class="ig-socials-grid">
                <div class="ig-field">
                  <label for="ig-pref-input" class="ig-label">Perfil da Prefeitura Municipal</label>
                  <div class="ig-input-group">
                    <span class="ig-at-prefix" aria-hidden="true">@</span>
                    <input
                      id="ig-pref-input"
                      v-model="prefeituraHandleInput"
                      type="text"
                      class="ig-input"
                      placeholder="ex.: prefeiturabh"
                      maxlength="30"
                      @input="handleCityHandlesChanged"
                    />
                  </div>
                </div>

                <div class="ig-field">
                  <label for="ig-transito-input" class="ig-label">Perfil do Órgão de Trânsito (opcional)</label>
                  <div class="ig-input-group">
                    <span class="ig-at-prefix" aria-hidden="true">@</span>
                    <input
                      id="ig-transito-input"
                      v-model="transitoHandleInput"
                      type="text"
                      class="ig-input"
                      placeholder="ex.: bhtransoficial"
                      maxlength="30"
                      @input="handleCityHandlesChanged"
                    />
                  </div>
                </div>
              </div>

              <div class="ig-socials-actions">
                <button
                  type="button"
                  class="ig-btn-secondary"
                  :disabled="isDiscoveringSocial"
                  @click="discoverOrValidateHandles(false)"
                >
                  <PanelIcon name="search" :size="14" />
                  <span>{{ isDiscoveringSocial ? 'Consultando...' : 'Sugerir @ automaticamente' }}</span>
                </button>

                <button
                  type="button"
                  class="ig-btn-secondary"
                  :disabled="isDiscoveringSocial || (!prefeituraHandleInput.trim() && !transitoHandleInput.trim())"
                  @click="discoverOrValidateHandles(true)"
                >
                  <PanelIcon name="check-circle" :size="14" />
                  <span>Validar @ no Instagram</span>
                </button>

                <button
                  type="button"
                  class="ig-btn-secondary"
                  :disabled="isSavingSocial || !prefeituraHandleInput.trim()"
                  @click="saveHandlesForCity"
                >
                  <PanelIcon name="save" :size="14" />
                  <span>{{ isSavingSocial ? 'Salvando...' : 'Salvar perfis da cidade' }}</span>
                </button>

                <label class="ig-check-label ig-tag-toggle">
                  <input
                    v-model="tagProfilesOnPhotos"
                    type="checkbox"
                    @change="handleCityHandlesChanged"
                  />
                  <span>Marcar perfis nas fotos e nos Stories</span>
                </label>
              </div>

              <!-- F56: confirmação imediata ao salvar perfis -->
              <p v-if="socialSaveFeedback" class="ig-social-saved-status" role="status">
                <PanelIcon name="check-circle" :size="15" />
                <span>{{ socialSaveFeedback }}</span>
              </p>

              <!-- Card de confirmação do perfil verificado -->
              <div
                v-if="discoveredPrefeituraInfo"
                class="ig-discovery-result"
                :class="{ 'is-unverified': !discoveredPrefeituraInfo.verified }"
              >
                <img
                  v-if="discoveredPrefeituraInfo.profilePictureUrl"
                  :src="discoveredPrefeituraInfo.profilePictureUrl"
                  alt="Foto de perfil encontrada no Instagram"
                  class="ig-discovery-avatar"
                />
                <div class="ig-discovery-text">
                  <strong v-if="discoveredPrefeituraInfo.username">
                    @{{ discoveredPrefeituraInfo.username }}
                    <span v-if="discoveredPrefeituraInfo.name">· {{ discoveredPrefeituraInfo.name }}</span>
                  </strong>
                  <p v-if="discoveredPrefeituraInfo.verified">
                    Perfil público ativo confirmado no Instagram
                    <span v-if="typeof discoveredPrefeituraInfo.followersCount === 'number'" class="tabular-nums">
                      ({{ discoveredPrefeituraInfo.followersCount.toLocaleString('pt-BR') }} seguidores)
                    </span>
                  </p>
                  <p v-else>{{ discoveredPrefeituraInfo.reason || 'Não foi possível confirmar este perfil automaticamente.' }}</p>
                  <p v-if="discoveredPrefeituraInfo.biography" class="ig-discovery-bio">
                    {{ discoveredPrefeituraInfo.biography }}
                  </p>
                  <!-- F23: sem nomes internos de variáveis ou códigos de erro -->
                  <p v-if="discoveredPrefeituraInfo.metaTokenExpired" class="ig-token-warn" role="alert">
                    <PanelIcon name="alert-triangle" :size="15" />
                    <span>A conexão oficial com a conta @pcdvale expirou. Peça ao suporte técnico para renovar a autorização antes de publicar.</span>
                  </p>
                </div>
              </div>

              <div class="ig-step-footer">
                <button type="button" class="ig-btn-secondary" @click="setCityStep(1)">
                  <PanelIcon name="arrow-left" :size="15" />
                  <span>Etapa anterior: Selecionar artes</span>
                </button>
                <button type="button" class="ig-btn-solid" @click="setCityStep(3)">
                  <span>Próxima etapa: Legenda e publicar</span>
                  <PanelIcon name="arrow-right" :size="15" />
                </button>
              </div>
            </div>

            <!-- ETAPA 3: Legenda e publicar (Stories / Feed / Feed + Stories separados) -->
            <div v-show="cityStep === 3" class="ig-panel-card">
              <div class="ig-card-header-flex">
                <div>
                  <h3 class="ig-card-title">3. Legenda e publicação em @pcdvale</h3>
                  <p class="ig-card-helper">
                    A legenda é obrigatória apenas para o <strong>Feed</strong>. Para publicar somente nos <strong>Stories</strong>, você pode avançar com o campo em branco.
                  </p>
                </div>

                <div class="ig-inline-btn-group">
                  <button
                    v-if="previousCityCaption !== null"
                    type="button"
                    class="ig-btn-secondary"
                    :disabled="isGeneratingCaption"
                    @click="undoCityCaption"
                  >
                    <PanelIcon name="undo" :size="14" />
                    <span>Desfazer</span>
                  </button>
                  <button
                    type="button"
                    class="ig-btn-secondary"
                    :disabled="isGeneratingCaption || isRenderingSlides || includedSlidesCount < 1"
                    @click="generateCityCaption(true)"
                  >
                    <PanelIcon name="sparkles" :size="14" />
                    <span>
                      {{
                        isGeneratingCaption
                          ? 'Gerando...'
                          : hasGeneratedCityCaption
                            ? 'Nova sugestão'
                            : 'Gerar legenda'
                      }}
                    </span>
                  </button>
                </div>
              </div>

              <div class="ig-field">
                <label for="ig-city-caption-textarea" class="ig-label">
                  Legenda do Feed (opcional para Stories)
                </label>
                <textarea
                  id="ig-city-caption-textarea"
                  v-model="cityCaptionText"
                  rows="8"
                  maxlength="2200"
                  class="ig-caption-textarea"
                  placeholder="Escreva a legenda ou clique em “Gerar legenda” para criar uma sugestão automática..."
                  @input="handleCityCaptionInput"
                ></textarea>
              </div>
              <div class="ig-caption-footer-meta tabular-nums">
                <span v-if="!cityCaptionText.trim()" class="ig-disabled-hint">
                  Preencha a legenda para liberar os botões de publicação no Feed.
                </span>
                <span v-else></span>
                <span>{{ cityCaptionText.length }} / 2200 caracteres</span>
              </div>

              <!-- 3 botões separados preservados: Stories | Feed | Feed + Stories -->
              <div v-if="!confirmingCityPublish" class="ig-publish-bar">
                <button
                  type="button"
                  class="ig-btn-story"
                  :disabled="isPublishing || isRenderingSlides || includedSlidesCount < 1"
                  @click="promptCityPublish('stories', $event)"
                >
                  <PanelIcon name="camera" :size="15" />
                  <span class="tabular-nums">Publicar nos Stories ({{ includedSlidesCount }})</span>
                </button>

                <button
                  type="button"
                  class="ig-btn-feed"
                  :disabled="isPublishing || isRenderingSlides || includedSlidesCount < 1 || !cityCaptionText.trim()"
                  @click="promptCityPublish('feed', $event)"
                >
                  <PanelIcon name="image" :size="15" />
                  <span>Publicar no Feed</span>
                </button>

                <button
                  type="button"
                  class="ig-btn-solid"
                  :disabled="isPublishing || isRenderingSlides || includedSlidesCount < 1 || !cityCaptionText.trim()"
                  @click="promptCityPublish('both', $event)"
                >
                  <PanelIcon name="send" :size="15" />
                  <span>Publicar Feed + Stories</span>
                </button>
              </div>

              <!-- F54: checklist inline de revisão antes de publicar -->
              <div
                v-else
                class="ig-confirm-box"
                role="group"
                aria-labelledby="ig-city-confirm-title"
                @keydown.esc.prevent="cancelCityPublishConfirm"
              >
                <p id="ig-city-confirm-title" class="ig-confirm-title">
                  <PanelIcon name="check-square" :size="17" />
                  <span>Revisar antes de publicar em @pcdvale</span>
                </p>
                <ul class="ig-confirm-checklist">
                  <li><strong>Destino:</strong> {{ cityPublishTargetLabel }} (conta oficial fixa @pcdvale)</li>
                  <li class="tabular-nums">
                    <strong>Conteúdo:</strong> {{ activeCityDraft.cidade }}/{{ activeCityDraft.estado }} · {{ includedSlidesCount }} {{ includedSlidesCount === 1 ? 'arte' : 'slides' }}
                  </li>
                  <li><strong>Marcações:</strong> {{ cityConfirmHandlesSummary }}</li>
                </ul>

                <div
                  v-if="pendingCityIncludesStories && !hasPreviewedCityStories"
                  class="ig-story-preview-warn"
                >
                  <PanelIcon name="alert-triangle" :size="15" />
                  <span>Você ainda não visualizou a prévia no formato Stories (9:16).</span>
                  <button type="button" class="ig-link-btn" @click="openCityStoriesPreview">
                    Conferir prévia Stories
                  </button>
                </div>

                <p class="ig-confirm-irreversible">
                  A publicação entrará no ar imediatamente em <strong>@pcdvale</strong> e só poderá ser removida diretamente no aplicativo do Instagram.
                </p>

                <div class="ig-confirm-actions">
                  <button
                    ref="cityConfirmCancelBtnRef"
                    type="button"
                    class="ig-btn-secondary"
                    :disabled="isPublishing"
                    @click="cancelCityPublishConfirm"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    class="ig-btn-solid"
                    :disabled="isPublishing"
                    @click="executeCityPublish()"
                  >
                    <PanelIcon v-if="!isPublishing" name="send" :size="15" />
                    <span>{{ isPublishing ? publishStepLabel : `Confirmar e publicar (${cityPublishTargetShort})` }}</span>
                  </button>
                </div>
              </div>

              <div class="ig-step-footer">
                <button type="button" class="ig-btn-secondary" @click="setCityStep(2)">
                  <PanelIcon name="arrow-left" :size="15" />
                  <span>Etapa anterior: Marcar poder público</span>
                </button>
                <span></span>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- MODO 2: RELATÓRIO POR PERÍODO (STEPPER EM 3 ETAPAS COM PERÍODO NO 1)  -->
    <!-- ===================================================================== -->
    <div
      v-show="subMode === 'general_report'"
      id="ig-panel-general_report"
      role="tabpanel"
      aria-labelledby="ig-tab-general_report"
      class="ig-report-container"
    >
      <!-- Stepper de 3 etapas — Relatório por período -->
      <nav class="ig-stepper-nav" aria-label="Etapas do relatório por período">
        <ol class="ig-stepper">
          <li v-for="st in REPORT_STEPS" :key="st.num" class="ig-step-item">
            <button
              type="button"
              class="ig-step-btn"
              :class="{ 'is-active': reportStep === st.num, 'is-done': reportStep > st.num }"
              :disabled="st.num > 1 && !canAdvanceReportFromStep1"
              :aria-current="reportStep === st.num ? 'step' : undefined"
              @click="setReportStep(st.num)"
            >
              <span class="ig-step-num tabular-nums" aria-hidden="true">
                <PanelIcon v-if="reportStep > st.num" name="check" :size="13" />
                <template v-else>{{ st.num }}</template>
              </span>
              <span class="ig-step-text">
                <span class="ig-step-label">{{ st.label }}</span>
                <span class="ig-step-meta tabular-nums">{{ reportStepMeta(st.num) }}</span>
              </span>
            </button>
          </li>
        </ol>
      </nav>

      <!-- Barra compacta com período selecionado nas etapas 2 e 3 -->
      <div v-if="reportStep > 1" class="ig-selected-period-bar">
        <div class="ig-selected-period-copy">
          <PanelIcon name="calendar" :size="16" />
          <span class="tabular-nums">
            Período selecionado: <strong>{{ reportPeriodSummaryLabel }}</strong> ·
            {{ reportStats.totalGeral.toLocaleString('pt-BR') }} registro(s) em {{ reportStats.cidadesCount }} cidade(s)
          </span>
        </div>
        <button type="button" class="ig-btn-secondary" @click="setReportStep(1)">
          <PanelIcon name="edit" :size="14" />
          <span>Alterar período</span>
        </button>
      </div>

      <!-- ETAPA 1: Período e textos -->
      <div v-show="reportStep === 1" class="ig-panel-card">
        <div class="ig-card-header-flex">
          <div>
            <h3 class="ig-card-title">1. Período e textos do relatório</h3>
            <p class="ig-card-helper">
              Escolha um atalho ou defina as datas inicial e final. Confira o resumo dos indicadores antes de avançar para a prévia da arte.
            </p>
          </div>
        </div>

        <div class="ig-preset-pills" role="group" aria-label="Atalhos de período">
          <button
            v-for="preset in reportPresets"
            :key="preset.id"
            type="button"
            class="ig-preset-btn"
            :class="{ 'is-active': activeReportPreset === preset.id }"
            :aria-pressed="activeReportPreset === preset.id"
            @click="applyReportPreset(preset.id)"
          >
            {{ preset.label }}
          </button>
        </div>

        <div class="ig-report-filters-grid">
          <div class="ig-field">
            <label for="ig-rep-start" class="ig-label">Data inicial</label>
            <input
              id="ig-rep-start"
              v-model="reportStartDate"
              type="date"
              :max="reportEndDate || undefined"
              class="ig-input is-standalone"
              :aria-invalid="isReportDateRangeInvalid ? 'true' : undefined"
              :aria-describedby="isReportDateRangeInvalid ? 'ig-rep-date-error' : undefined"
              @change="handleCustomReportDatesChange"
            />
          </div>

          <div class="ig-field">
            <label for="ig-rep-end" class="ig-label">Data final</label>
            <input
              id="ig-rep-end"
              v-model="reportEndDate"
              type="date"
              :min="reportStartDate || undefined"
              class="ig-input is-standalone"
              :aria-invalid="isReportDateRangeInvalid ? 'true' : undefined"
              :aria-describedby="isReportDateRangeInvalid ? 'ig-rep-date-error' : undefined"
              @change="handleCustomReportDatesChange"
            />
          </div>

          <div class="ig-field">
            <label for="ig-rep-title" class="ig-label">Título principal na arte</label>
            <input
              id="ig-rep-title"
              v-model="reportTitleText"
              type="text"
              maxlength="64"
              class="ig-input is-standalone"
              placeholder="Cidades mais acessíveis acontecem aqui"
              @input="handleReportTextChanged"
            />
          </div>

          <div class="ig-field">
            <label for="ig-rep-story-tags" class="ig-label">Perfis para marcar nos Stories (opcional)</label>
            <input
              id="ig-rep-story-tags"
              v-model="reportStoryHandlesInput"
              type="text"
              maxlength="95"
              class="ig-input is-standalone"
              placeholder="Ex.: prefeiturabh, bhtransoficial"
              @input="handleReportTextChanged"
            />
          </div>
        </div>

        <p v-if="isReportDateRangeInvalid" id="ig-rep-date-error" class="login-error-alert ig-mt-sm" role="alert">
          A data inicial não pode ser posterior à data final. Ajuste o intervalo para continuar.
        </p>

        <div v-else-if="reportLoadError" class="panel-load-error-banner ig-mt-sm" role="alert">
          <div class="panel-load-error-copy">
            <PanelIcon name="alert-triangle" :size="18" />
            <div>
              <strong>Não foi possível calcular o relatório</strong>
              <p>{{ reportLoadError }}</p>
            </div>
          </div>
          <button type="button" class="btn-retry-load" :disabled="isLoadingReport" @click="refreshGeneralReportData">
            <PanelIcon name="refresh" :size="14" />
            <span>Tentar novamente</span>
          </button>
        </div>

        <!-- Resumo ao vivo dos indicadores do período -->
        <div
          v-else-if="isLoadingReport"
          class="ig-rendering-indicator ig-mt-sm"
          role="status"
        >
          <span class="ig-mini-spinner" aria-hidden="true"></span>
          <span>Calculando indicadores do período selecionado...</span>
        </div>

        <div v-else-if="hasLoadedReport && reportStats.totalGeral <= 0" class="ig-empty-box ig-mt-sm">
          <span class="empty-icon" aria-hidden="true">
            <PanelIcon name="calendar" :size="22" />
          </span>
          <p class="ig-empty-title">Nenhum registro encontrado neste período</p>
          <p class="ig-empty-desc">
            Não há ocorrências ou correções registradas em {{ reportPeriodSummaryLabel }}. Selecione outro intervalo acima para continuar.
          </p>
        </div>

        <dl v-else class="ig-stats-strip tabular-nums" aria-label="Resumo dos indicadores do período">
          <div class="ig-stat-box">
            <dt>Total de registros</dt>
            <dd>{{ reportStats.totalGeral.toLocaleString('pt-BR') }}</dd>
          </div>
          <div class="ig-stat-box">
            <dt>Cidades</dt>
            <dd>{{ reportStats.cidadesCount.toLocaleString('pt-BR') }}</dd>
          </div>
          <div class="ig-stat-box">
            <dt>Trânsito</dt>
            <dd>{{ reportStats.infracoesTransito.toLocaleString('pt-BR') }}</dd>
          </div>
          <div class="ig-stat-box">
            <dt>Mobilidade urbana</dt>
            <dd>{{ reportStats.mobilidadeUrbana.toLocaleString('pt-BR') }}</dd>
          </div>
          <div class="ig-stat-box is-green">
            <dt>Resolvidos</dt>
            <dd>{{ reportStats.resolvidos.toLocaleString('pt-BR') }}</dd>
          </div>
        </dl>

        <details class="ig-optional-details ig-mt-sm">
          <summary class="ig-optional-summary">
            <span>Personalizar rodapé roxo (opcional)</span>
            <PanelIcon name="chevron-down" :size="15" class="ig-optional-chevron" />
          </summary>
          <div class="ig-optional-body ig-report-footer-grid">
            <div class="ig-field">
              <label for="ig-rep-footer-msg" class="ig-label">Frase no rodapé roxo</label>
              <input
                id="ig-rep-footer-msg"
                v-model="reportFooterMessageInput"
                type="text"
                maxlength="140"
                class="ig-input is-standalone"
                placeholder="Com seu apoio e denúncia 100% anônima..."
                @input="handleReportFooterChanged"
              />
            </div>

            <div class="ig-field">
              <label for="ig-rep-footer-url" class="ig-label">Endereço / link no rodapé roxo</label>
              <input
                id="ig-rep-footer-url"
                v-model="reportFooterUrlInput"
                type="text"
                maxlength="90"
                class="ig-input is-standalone"
                placeholder="Ex.: www.valepcd.com.br/multei"
                @input="handleReportFooterChanged"
              />
            </div>
          </div>
        </details>

        <div class="ig-step-footer">
          <span v-if="reportStep1BlockReason" class="ig-disabled-hint">
            {{ reportStep1BlockReason }}
          </span>
          <span v-else></span>
          <button
            type="button"
            class="ig-btn-solid"
            :disabled="!canAdvanceReportFromStep1"
            @click="setReportStep(2)"
          >
            <span>Próxima etapa: Prévia da arte</span>
            <PanelIcon name="arrow-right" :size="15" />
          </button>
        </div>
      </div>

      <!-- ETAPA 2: Prévia da arte (Feed 4:5 | Stories 9:16 + download) -->
      <div v-show="reportStep === 2" class="ig-panel-card">
        <div class="ig-card-header-flex">
          <div>
            <h3 class="ig-card-title">2. Prévia da arte do relatório</h3>
            <p class="ig-card-helper">
              Alterne entre <strong>Feed (4:5)</strong> e <strong>Stories (9:16)</strong> para conferir o resultado final antes de gerar a legenda.
            </p>
          </div>

          <div class="ig-header-actions">
            <div class="ig-format-toggle" role="group" aria-label="Formato da arte do relatório">
              <button
                type="button"
                class="ig-format-btn"
                :class="{ 'is-active': reportPreviewFormat === 'feed' }"
                :aria-pressed="reportPreviewFormat === 'feed'"
                @click="switchReportPreviewFormat('feed')"
              >
                <PanelIcon name="image" :size="14" />
                <span>Feed (4:5)</span>
              </button>
              <button
                type="button"
                class="ig-format-btn"
                :class="{ 'is-active': reportPreviewFormat === 'stories' }"
                :aria-pressed="reportPreviewFormat === 'stories'"
                @click="switchReportPreviewFormat('stories')"
              >
                <PanelIcon name="camera" :size="14" />
                <span>Stories (9:16)</span>
              </button>
            </div>

            <button
              type="button"
              class="ig-btn-secondary"
              :disabled="!activeReportFile || isLoadingReport || isRenderingReportCard"
              @click="downloadReportCard"
            >
              <PanelIcon name="download" :size="14" />
              <span>Baixar {{ reportPreviewFormat === 'stories' ? 'Story' : 'arte' }}</span>
            </button>
          </div>
        </div>

        <div v-if="reportRenderError" class="panel-load-error-banner" role="alert">
          <div class="panel-load-error-copy">
            <PanelIcon name="alert-triangle" :size="18" />
            <div>
              <strong>Erro ao gerar a arte do relatório</strong>
              <p>{{ reportRenderError }}</p>
            </div>
          </div>
          <button type="button" class="btn-retry-load" :disabled="isRenderingReportCard" @click="renderGeneralReportCardNow">
            <PanelIcon name="refresh" :size="14" />
            <span>Tentar novamente</span>
          </button>
        </div>

        <div v-else-if="isLoadingReport || isRenderingReportCard" class="ig-rendering-indicator" role="status">
          <span class="ig-mini-spinner" aria-hidden="true"></span>
          <span>{{ isLoadingReport ? 'Calculando indicadores do período...' : 'Atualizando prévia da arte...' }}</span>
        </div>

        <div v-if="activeReportPreviewUrl" class="ig-report-img-holder">
          <img
            :src="activeReportPreviewUrl"
            :alt="`Prévia da arte do relatório (${reportPreviewFormat === 'stories' ? 'Stories 9:16' : 'Feed 4:5'}) para ${reportPeriodSummaryLabel}`"
            class="ig-report-preview-img"
          />
        </div>

        <div class="ig-step-footer">
          <button type="button" class="ig-btn-secondary" @click="setReportStep(1)">
            <PanelIcon name="arrow-left" :size="15" />
            <span>Etapa anterior: Período e textos</span>
          </button>
          <button type="button" class="ig-btn-solid" @click="setReportStep(3)">
            <span>Próxima etapa: Legenda e publicar</span>
            <PanelIcon name="arrow-right" :size="15" />
          </button>
        </div>
      </div>

      <!-- ETAPA 3: Legenda e publicar (Stories / Feed / Feed + Stories separados) -->
      <div v-show="reportStep === 3" class="ig-panel-card">
        <div class="ig-card-header-flex">
          <div>
            <h3 class="ig-card-title">3. Legenda e publicação em @pcdvale</h3>
            <p class="ig-card-helper">
              A sugestão direciona o público para <strong>valepcd.com.br/multei/sobre</strong>. Para publicar apenas nos <strong>Stories</strong>, a legenda é opcional.
            </p>
          </div>

          <div class="ig-inline-btn-group">
            <button
              v-if="previousReportCaption !== null"
              type="button"
              class="ig-btn-secondary"
              :disabled="isGeneratingReportCaption"
              @click="undoReportCaption"
            >
              <PanelIcon name="undo" :size="14" />
              <span>Desfazer</span>
            </button>
            <button
              type="button"
              class="ig-btn-secondary"
              :disabled="isGeneratingReportCaption || isLoadingReport || isRenderingReportCard || reportStats.totalGeral <= 0"
              @click="generateReportCaption"
            >
              <PanelIcon name="sparkles" :size="14" />
              <span>
                {{
                  isGeneratingReportCaption
                    ? 'Gerando...'
                    : hasGeneratedReportCaption
                      ? 'Nova sugestão'
                      : 'Gerar legenda'
                }}
              </span>
            </button>
          </div>
        </div>

        <!-- F56: preserva legenda editada quando o período muda -->
        <div v-if="reportCaptionOutdated" class="concurrent-update-banner" role="status">
          <span>O período do relatório foi alterado depois que esta legenda foi escrita. Os números no texto podem estar desatualizados.</span>
          <div class="ig-inline-btn-group">
            <button type="button" class="ig-btn-secondary" @click="reportCaptionOutdated = false">
              Manter meu texto
            </button>
            <button
              type="button"
              class="ig-btn-solid"
              :disabled="isGeneratingReportCaption"
              @click="generateReportCaption"
            >
              <PanelIcon name="sparkles" :size="14" />
              <span>Atualizar legenda</span>
            </button>
          </div>
        </div>

        <div class="ig-field">
          <label for="ig-report-caption-textarea" class="ig-label">
            Legenda do Feed (opcional para Stories)
          </label>
          <textarea
            id="ig-report-caption-textarea"
            v-model="reportCaptionText"
            rows="9"
            maxlength="2200"
            class="ig-caption-textarea"
            placeholder="Escreva a legenda ou clique em “Gerar legenda” para criar uma sugestão automática..."
            @input="handleReportCaptionInput"
          ></textarea>
        </div>
        <div class="ig-caption-footer-meta tabular-nums">
          <span v-if="!reportCaptionText.trim()" class="ig-disabled-hint">
            Preencha a legenda para liberar os botões de publicação no Feed.
          </span>
          <span v-else></span>
          <span>{{ reportCaptionText.length }} / 2200 caracteres</span>
        </div>

        <!-- 3 botões separados preservados: Stories | Feed | Feed + Stories -->
        <div v-if="!confirmingReportPublish" class="ig-publish-bar">
          <button
            type="button"
            class="ig-btn-story"
            :disabled="isPublishing || isLoadingReport || isRenderingReportCard || !activeReportFile || reportStats.totalGeral <= 0"
            @click="promptReportPublish('stories', $event)"
          >
            <PanelIcon name="camera" :size="15" />
            <span>Publicar nos Stories</span>
          </button>

          <button
            type="button"
            class="ig-btn-feed"
            :disabled="isPublishing || isLoadingReport || isRenderingReportCard || !activeReportFile || !reportCaptionText.trim() || reportStats.totalGeral <= 0"
            @click="promptReportPublish('feed', $event)"
          >
            <PanelIcon name="image" :size="15" />
            <span>Publicar no Feed</span>
          </button>

          <button
            type="button"
            class="ig-btn-solid"
            :disabled="isPublishing || isLoadingReport || isRenderingReportCard || !activeReportFile || !reportCaptionText.trim() || reportStats.totalGeral <= 0"
            @click="promptReportPublish('both', $event)"
          >
            <PanelIcon name="send" :size="15" />
            <span>Publicar Feed + Stories</span>
          </button>
        </div>

        <!-- F54: checklist inline de revisão antes de publicar o relatório -->
        <div
          v-else
          class="ig-confirm-box"
          role="group"
          aria-labelledby="ig-report-confirm-title"
          @keydown.esc.prevent="cancelReportPublishConfirm"
        >
          <p id="ig-report-confirm-title" class="ig-confirm-title">
            <PanelIcon name="check-square" :size="17" />
            <span>Revisar relatório antes de publicar em @pcdvale</span>
          </p>
          <ul class="ig-confirm-checklist">
            <li><strong>Destino:</strong> {{ reportPublishTargetLabel }} (conta oficial fixa @pcdvale)</li>
            <li class="tabular-nums">
              <strong>Período:</strong> {{ reportPeriodSummaryLabel }} · {{ reportStats.totalGeral.toLocaleString('pt-BR') }} registro(s)
            </li>
            <li v-if="pendingReportIncludesStories">
              <strong>Perfis marcados nos Stories:</strong> {{ reportConfirmStoryHandlesSummary }}
            </li>
          </ul>

          <div
            v-if="pendingReportIncludesStories && !hasPreviewedReportStories"
            class="ig-story-preview-warn"
          >
            <PanelIcon name="alert-triangle" :size="15" />
            <span>Você ainda não visualizou a prévia do relatório em Stories (9:16).</span>
            <button type="button" class="ig-link-btn" @click="openReportStoriesPreview">
              Conferir prévia Stories
            </button>
          </div>

          <p class="ig-confirm-irreversible">
            A publicação entrará no ar imediatamente em <strong>@pcdvale</strong> e só poderá ser removida diretamente no aplicativo do Instagram.
          </p>

          <div class="ig-confirm-actions">
            <button
              ref="reportConfirmCancelBtnRef"
              type="button"
              class="ig-btn-secondary"
              :disabled="isPublishing"
              @click="cancelReportPublishConfirm"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="ig-btn-solid"
              :disabled="isPublishing"
              @click="executeReportPublish()"
            >
              <PanelIcon v-if="!isPublishing" name="send" :size="15" />
              <span>{{ isPublishing ? publishStepLabel : `Confirmar e publicar (${reportPublishTargetShort})` }}</span>
            </button>
          </div>
        </div>

        <div class="ig-step-footer">
          <button type="button" class="ig-btn-secondary" @click="setReportStep(2)">
            <PanelIcon name="arrow-left" :size="15" />
            <span>Etapa anterior: Prévia da arte</span>
          </button>
          <span></span>
        </div>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- MODAL DE ENQUADRAMENTO / RECORTE COM useModalAccessibility (F1 — P0)  -->
    <!-- ===================================================================== -->
    <div
      v-if="cropModalSlot"
      ref="cropModalRef"
      class="ig-crop-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ig-crop-modal-title"
      @click.self="closeCropModal"
    >
      <div class="ig-crop-modal-card">
        <div class="ig-crop-modal-header">
          <div>
            <h3 id="ig-crop-modal-title" class="ig-crop-modal-title tabular-nums">
              <PanelIcon name="crop" :size="17" />
              <span>Ajustar foto no quadro — Slide {{ cropModalSlotIdx + 1 }}</span>
            </h3>
            <p class="ig-crop-modal-subtitle">
              Arraste a imagem para posicionar e use os controles abaixo para ajustar zoom e recorte.
            </p>
          </div>
          <button
            type="button"
            class="ig-crop-close-btn"
            aria-label="Fechar ajuste de foto"
            @click="closeCropModal"
          >
            <PanelIcon name="close" :size="17" />
          </button>
        </div>

        <div
          v-if="cropModalSlot.item.secondaryPhotoUrl || cropModalSlot.item.category === 'resolvido'"
          class="ig-crop-source-bar"
        >
          <template v-if="cropModalSlot.item.category === 'resolvido' && cropModalSlot.item.resolvedPhotoUrl">
            <span class="ig-crop-source-label">Quadro em ajuste:</span>
            <div class="ig-photo-choice-bar" role="group" aria-label="Escolher quadro para ajustar">
              <button
                type="button"
                class="ig-photo-choice-btn"
                :class="{ 'is-active': cropModalTargetSide === 'main' }"
                :aria-pressed="cropModalTargetSide === 'main'"
                @click="switchCropModalSide('main')"
              >
                Foto antes
              </button>
              <button
                type="button"
                class="ig-photo-choice-btn"
                :class="{ 'is-active': cropModalTargetSide === 'resolved' }"
                :aria-pressed="cropModalTargetSide === 'resolved'"
                @click="switchCropModalSide('resolved')"
              >
                Foto depois
              </button>
            </div>
          </template>

          <template v-else-if="cropModalSlot.item.secondaryPhotoUrl">
            <span class="ig-crop-source-label">Foto da publicação:</span>
            <div class="ig-photo-choice-bar" role="group" aria-label="Escolher foto da publicação">
              <button
                type="button"
                class="ig-photo-choice-btn"
                :class="{ 'is-active': cropModalPhotoIndex === 1 }"
                :aria-pressed="cropModalPhotoIndex === 1"
                @click="switchCropModalPhotoIndex(1)"
              >
                Foto 1
              </button>
              <button
                type="button"
                class="ig-photo-choice-btn"
                :class="{ 'is-active': cropModalPhotoIndex === 2 }"
                :aria-pressed="cropModalPhotoIndex === 2"
                @click="switchCropModalPhotoIndex(2)"
              >
                Foto 2
              </button>
            </div>
          </template>
        </div>

        <div class="ig-crop-stage-wrapper">
          <div
            class="ig-crop-canvas-shell"
            :class="{
              'is-dragging': isDraggingCropCanvas,
              'is-half-frame': cropModalSlot.item.category === 'resolvido'
            }"
          >
            <canvas
              ref="cropCanvasRef"
              :width="cropCanvasDimensions.width"
              :height="cropCanvasDimensions.height"
              class="ig-crop-canvas"
              @pointerdown="onCropPointerDown"
              @pointermove="onCropPointerMove"
              @pointerup="onCropPointerUp"
              @pointercancel="onCropPointerUp"
              @wheel.prevent="onCropWheel"
            ></canvas>
            <div v-if="isLoadingCropImage" class="ig-crop-loading-overlay" role="status">
              Carregando foto...
            </div>
            <!-- F55: erro explícito de carregamento da imagem no modal de recorte -->
            <div v-else-if="cropImageError" class="ig-crop-loading-overlay is-error" role="alert">
              <p>{{ cropImageError }}</p>
              <button type="button" class="ig-btn-secondary" @click="loadCropModalActiveImage">
                <PanelIcon name="refresh" :size="14" />
                <span>Tentar novamente</span>
              </button>
            </div>
            <span v-else class="ig-crop-drag-hint">
              Arraste para mover · role para aproximar
            </span>
          </div>
        </div>

        <div class="ig-crop-sliders-grid">
          <div class="ig-crop-slider-row">
            <div class="ig-crop-slider-header">
              <label for="ig-crop-zoom-range">Zoom (recorte)</label>
              <strong class="tabular-nums">{{ Math.round(activeWorkingCrop.zoom * 100) }}%</strong>
            </div>
            <input
              id="ig-crop-zoom-range"
              type="range"
              min="1"
              max="3"
              step="0.02"
              :value="activeWorkingCrop.zoom"
              class="ig-crop-range"
              @input="onCropZoomSliderInput"
            />
          </div>

          <div class="ig-crop-slider-row">
            <div class="ig-crop-slider-header">
              <label for="ig-crop-x-range">Posição horizontal (esquerda / direita)</label>
              <strong class="tabular-nums">{{ Math.round(activeWorkingCrop.offsetX * 100) }}%</strong>
            </div>
            <input
              id="ig-crop-x-range"
              type="range"
              min="-1"
              max="1"
              step="0.02"
              :value="activeWorkingCrop.offsetX"
              class="ig-crop-range"
              @input="onCropOffsetXSliderInput"
            />
          </div>

          <div class="ig-crop-slider-row">
            <div class="ig-crop-slider-header">
              <label for="ig-crop-y-range">Posição vertical (topo / base)</label>
              <strong class="tabular-nums">{{ Math.round(activeWorkingCrop.offsetY * 100) }}%</strong>
            </div>
            <input
              id="ig-crop-y-range"
              type="range"
              min="-1"
              max="1"
              step="0.02"
              :value="activeWorkingCrop.offsetY"
              class="ig-crop-range"
              @input="onCropOffsetYSliderInput"
            />
          </div>
        </div>

        <div class="ig-crop-modal-footer">
          <button type="button" class="ig-btn-secondary" @click="resetCropModalCurrent">
            <PanelIcon name="undo" :size="14" />
            <span>Centralizar original</span>
          </button>

          <div class="ig-crop-footer-right">
            <button type="button" class="ig-btn-secondary" :disabled="isApplyingCrop" @click="closeCropModal">
              Cancelar
            </button>
            <button
              type="button"
              class="ig-btn-solid"
              :disabled="isApplyingCrop || isLoadingCropImage || Boolean(cropImageError)"
              @click="applyCropModalChanges"
            >
              <PanelIcon v-if="!isApplyingCrop" name="check" :size="15" />
              <span>{{ isApplyingCrop ? 'Aplicando...' : 'Aplicar no slide' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import {
  fetchInstagramDailyDraftsForAdmin,
  fetchInstagramGeneralReportForPeriod,
  getBrazilDateKey,
  getCurrentMulteiAdminIdToken,
  saveMulteiCitySocialProfile,
  saveMulteiInstagramPublishedPost,
  uploadTemporaryInstagramStagingSlides,
  deleteTemporaryInstagramStagingSlides,
  type InstagramDailyCityDraft,
  type InstagramDraftCandidateItem,
  type InstagramPeriodReportData
} from '~/services/firebaseService';
import {
  generateInstagramCarouselSlideFile,
  generateInstagramGeneralReportFile,
  generateInstagramStorySlideWithTags,
  generateInstagramGeneralReportStoryWithTags,
  downloadGeneratedCardFile,
  readSavedMulteiFooterPrefs,
  saveMulteiFooterPrefs,
  loadImageForCanvas,
  drawInteractiveCropFrame,
  type InstagramStoryUserTagPoint
} from '~/services/imageProcessor';
import { useModalAccessibility } from '~/composables/useModalAccessibility';
import { useOptionalMulteiPanelShared } from '~/composables/useMulteiPanelShared';
import PanelIcon from './panel/PanelIcon.vue';

const props = withDefaults(
  defineProps<{
    adminEmail: string;
    active?: boolean;
  }>(),
  {
    active: true
  }
);

const shared = useOptionalMulteiPanelShared();

type SubMode = 'city_daily' | 'general_report';
type StepNum = 1 | 2 | 3;
type PublishTargetMode = 'feed' | 'stories' | 'both';
type PreviewFormatMode = 'feed' | 'stories';

const CITY_STEPS: Array<{ num: StepNum; label: string }> = [
  { num: 1, label: 'Selecionar artes' },
  { num: 2, label: 'Marcar poder público' },
  { num: 3, label: 'Legenda e publicar' }
];

const REPORT_STEPS: Array<{ num: StepNum; label: string }> = [
  { num: 1, label: 'Período e textos' },
  { num: 2, label: 'Prévia da arte' },
  { num: 3, label: 'Legenda e publicar' }
];

interface NormalizedCropState {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

interface CuratedSlideSlot {
  item: InstagramDraftCandidateItem;
  included: boolean;
  selectedPhoto: 1 | 2;
  crop: NormalizedCropState;
  resolvedCrop: NormalizedCropState;
}

interface SavedCityDraftState {
  dateKey: string;
  slots: CuratedSlideSlot[];
  prefeitura: string;
  transito: string;
  tagOnPhotos: boolean;
  caption: string;
  previousCaption: string | null;
  step: StepNum;
  previewedStories: boolean;
  dirty: boolean;
}

function createDefaultCropState(): NormalizedCropState {
  return { zoom: 1, offsetX: 0, offsetY: 0 };
}

function cloneSlots(slots: CuratedSlideSlot[]): CuratedSlideSlot[] {
  return slots.map((s) => ({
    item: s.item,
    included: s.included,
    selectedPhoto: s.selectedPhoto,
    crop: { ...s.crop },
    resolvedCrop: { ...s.resolvedCrop }
  }));
}

interface DiscoveredSocialPreview {
  verified: boolean;
  username: string;
  name?: string;
  biography?: string;
  followersCount?: number;
  profilePictureUrl?: string;
  reason?: string;
  metaTokenExpired?: boolean;
  verificationSource?: 'meta_graph' | 'instagram_public';
}

interface FeedbackBannerState {
  type: 'success' | 'error';
  title: string;
  message: string;
  permalink?: string;
  retryStoriesScope?: 'city' | 'report';
}

// F23: traduz erros técnicos em instruções humanas sem vazar nomes de variáveis ou APIs
function translateInstagramError(err: any, fallback: string): string {
  const status = Number(err?.statusCode || err?.data?.statusCode || 0);
  const raw = `${err?.code || ''} ${err?.data?.statusMessage || ''} ${err?.message || ''}`.toLowerCase();
  if (
    raw.includes('190') ||
    raw.includes('oauth') ||
    raw.includes('token') && (raw.includes('expir') || raw.includes('invalid') || raw.includes('session'))
  ) {
    return 'A conexão oficial com a conta @pcdvale expirou. Peça ao suporte técnico para renovar a autorização do Instagram antes de tentar novamente.';
  }
  if (status === 401 || status === 403 || raw.includes('permission')) {
    return 'Sua sessão não tem permissão para concluir esta ação. Atualize a página ou entre novamente.';
  }
  if (status === 429 || raw.includes('rate limit') || raw.includes('too many')) {
    return 'O Instagram atingiu temporariamente o limite de solicitações. Aguarde alguns minutos e tente novamente.';
  }
  if (raw.includes('network') || raw.includes('failed to fetch') || raw.includes('offline')) {
    return 'Falha de conexão com a internet. Verifique sua rede e tente novamente.';
  }
  return fallback;
}

const tabCityRef = ref<HTMLButtonElement | null>(null);
const tabReportRef = ref<HTMLButtonElement | null>(null);
const feedbackBannerRef = ref<HTMLElement | null>(null);
const cityConfirmCancelBtnRef = ref<HTMLButtonElement | null>(null);
const reportConfirmCancelBtnRef = ref<HTMLButtonElement | null>(null);
let cityPublishReturnFocusEl: HTMLElement | null = null;
let reportPublishReturnFocusEl: HTMLElement | null = null;

const subMode = ref<SubMode>('city_daily');
const feedbackBanner = ref<FeedbackBannerState | null>(null);
const hasInitializedDaily = ref(false);
const hasNewDayAvailable = ref(false);

async function showFeedback(next: FeedbackBannerState): Promise<void> {
  feedbackBanner.value = next;
  shared?.announceSr(`${next.title}. ${next.message}`);
  await nextTick();
  feedbackBannerRef.value?.scrollIntoView({ block: 'nearest' });
}

// ============================================================================
// ESTADO MODO 1: CIDADES DE HOJE
// ============================================================================
const todayDateKey = ref<string>(getBrazilDateKey());
const isLoadingDaily = ref(false);
const dailyLoadError = ref('');
const dailyDrafts = ref<InstagramDailyCityDraft[]>([]);
const selectedCityKey = ref<string>('');
const cityStep = ref<StepNum>(1);
const cityPreviewFormat = ref<PreviewFormatMode>('feed');
const hasPreviewedCityStories = ref(false);
const cityFooterUrlInput = ref('www.valepcd.com.br/multei');

const curatedSlots = ref<CuratedSlideSlot[]>([]);
const swapPickerSlotIdx = ref<number | null>(null);
const slotFeedFiles = ref<Record<string, File>>({});
const slotFeedPreviewUrls = ref<Record<string, string>>({});
const slotStoryFiles = ref<Record<string, File>>({});
const slotStoryPreviewUrls = ref<Record<string, string>>({});
const slotStoryUserTags = ref<Record<string, InstagramStoryUserTagPoint[]>>({});
const storySlidesDirty = ref(true);
const feedSlidesDirty = ref(true);
const isRenderingSlides = ref(false);
const cityRenderError = ref('');
const multiDownloadNotice = ref('');
let multiDownloadTimer: ReturnType<typeof setTimeout> | null = null;
let slideRenderSeq = 0;
let cityStoryDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let cityFooterDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let socialSaveTimer: ReturnType<typeof setTimeout> | null = null;

// F11: preservação de edições por cidade (slots, recorte, capa, foto, @, legenda, etapa)
const cityDraftStates = new Map<string, SavedCityDraftState>();
const dirtyCitiesVersion = ref(0);
const currentCityDirty = ref(false);

const markCurrentCityDirty = () => {
  currentCityDirty.value = true;
  persistActiveCityState();
};

function persistActiveCityState(): void {
  const key = selectedCityKey.value;
  if (!key || !activeCityDraft.value) return;
  cityDraftStates.set(key, {
    dateKey: activeCityDraft.value.dateKey,
    slots: cloneSlots(curatedSlots.value),
    prefeitura: prefeituraHandleInput.value,
    transito: transitoHandleInput.value,
    tagOnPhotos: tagProfilesOnPhotos.value,
    caption: cityCaptionText.value,
    previousCaption: previousCityCaption.value,
    step: cityStep.value,
    previewedStories: hasPreviewedCityStories.value,
    dirty: currentCityDirty.value
  });
  dirtyCitiesVersion.value++;
}

// Modal de Enquadramento / Recorte (F1 — P0: useModalAccessibility)
const cropModalRef = ref<HTMLElement | null>(null);
const cropModalSlotIdx = ref<number>(-1);
const cropModalPhotoIndex = ref<1 | 2>(1);
const cropModalTargetSide = ref<'main' | 'resolved'>('main');
const cropModalWorkingMain = ref<NormalizedCropState>(createDefaultCropState());
const cropModalWorkingResolved = ref<NormalizedCropState>(createDefaultCropState());
const cropCanvasRef = ref<HTMLCanvasElement | null>(null);
const isLoadingCropImage = ref(false);
const cropImageError = ref('');
const isApplyingCrop = ref(false);
const isDraggingCropCanvas = ref(false);
let cropLoadedImg: HTMLImageElement | null = null;
let cropMaxShiftX = 0;
let cropMaxShiftY = 0;
let dragStartClientX = 0;
let dragStartClientY = 0;
let dragStartOffsetX = 0;
let dragStartOffsetY = 0;

const cropModalSlot = computed<CuratedSlideSlot | null>(() => {
  const idx = cropModalSlotIdx.value;
  if (idx < 0 || idx >= curatedSlots.value.length) return null;
  return curatedSlots.value[idx] || null;
});

const isCropModalOpen = computed(() => Boolean(cropModalSlot.value));

useModalAccessibility({
  modalRef: cropModalRef,
  isOpen: isCropModalOpen,
  canClose: () => !isApplyingCrop.value,
  onRequestClose: () => {
    closeCropModal();
    return 'closed';
  }
});

const activeWorkingCrop = computed<NormalizedCropState>(() =>
  cropModalTargetSide.value === 'resolved' ? cropModalWorkingResolved.value : cropModalWorkingMain.value
);

const cropCanvasDimensions = computed<{ width: number; height: number }>(() => {
  const slot = cropModalSlot.value;
  const isStory = cityPreviewFormat.value === 'stories';
  if (slot?.item.category === 'resolvido') {
    return isStory ? { width: 460, height: 924 } : { width: 464, height: 756 };
  }
  return isStory ? { width: 932, height: 924 } : { width: 940, height: 756 };
});

const prefeituraHandleInput = ref('');
const transitoHandleInput = ref('');
const tagProfilesOnPhotos = ref(true);
const isDiscoveringSocial = ref(false);
const isSavingSocial = ref(false);
const socialSaveFeedback = ref('');
const discoveredPrefeituraInfo = ref<DiscoveredSocialPreview | null>(null);

const cityCaptionText = ref('');
const previousCityCaption = ref<string | null>(null);
const isGeneratingCaption = ref(false);
let captionVariationCounter = 1;

const confirmingCityPublish = ref(false);
const pendingCityPublishTarget = ref<PublishTargetMode>('feed');
const isPublishing = ref(false);
const publishStepLabel = ref('Publicando...');

// ============================================================================
// ESTADO MODO 2: RELATÓRIO POR PERÍODO
// ============================================================================
type ReportPresetId = 'today' | 'last7' | 'last30' | 'thisMonth' | 'all' | 'custom';
const reportPresets: Array<{ id: ReportPresetId; label: string }> = [
  { id: 'last7', label: 'Últimos 7 dias' },
  { id: 'thisMonth', label: 'Este mês' },
  { id: 'last30', label: 'Últimos 30 dias' },
  { id: 'today', label: 'Hoje' },
  { id: 'all', label: 'Todo o período' }
];

const reportStep = ref<StepNum>(1);
const activeReportPreset = ref<ReportPresetId>('last7');
const reportPreviewFormat = ref<PreviewFormatMode>('feed');
const hasPreviewedReportStories = ref(false);
const reportStartDate = ref('');
const reportEndDate = ref('');
const reportTitleText = ref('Cidades mais acessíveis acontecem aqui');
const reportStoryHandlesInput = ref('');
const reportFooterMessageInput = ref(
  'Com seu apoio e denúncia 100% anônima podemos juntos criar cidades mais acessíveis!'
);
const reportFooterUrlInput = ref('www.valepcd.com.br/multei');
const isLoadingReport = ref(false);
const hasLoadedReport = ref(false);
const reportLoadError = ref('');
const reportRenderError = ref('');
const reportStats = ref<InstagramPeriodReportData>({
  totalGeral: 0,
  cidadesCount: 0,
  infracoesTransito: 0,
  mobilidadeUrbana: 0,
  resolvidos: 0,
  topCities: []
});
const reportFeedFile = ref<File | null>(null);
const reportFeedPreviewUrl = ref('');
const reportStoryFile = ref<File | null>(null);
const reportStoryPreviewUrl = ref('');
const reportStoryUserTags = ref<InstagramStoryUserTagPoint[]>([]);
const isRenderingReportCard = ref(false);
const reportCaptionText = ref('');
const previousReportCaption = ref<string | null>(null);
const reportCaptionOutdated = ref(false);
const isReportDirty = ref(false);
const isGeneratingReportCaption = ref(false);
const confirmingReportPublish = ref(false);
const pendingReportPublishTarget = ref<PublishTargetMode>('feed');
let reportRenderDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let midnightRolloverTimer: ReturnType<typeof setInterval> | null = null;

// Computeds
const activeCityDraft = computed<InstagramDailyCityDraft | null>(
  () => dailyDrafts.value.find((d) => d.cityKey === selectedCityKey.value) || null
);

const includedSlots = computed<CuratedSlideSlot[]>(() => curatedSlots.value.filter((s) => s.included));
const includedSlidesCount = computed<number>(() => includedSlots.value.length);

const activeCityFilesMap = computed<Record<string, File>>(() =>
  cityPreviewFormat.value === 'stories' ? slotStoryFiles.value : slotFeedFiles.value
);

const activeCityPreviewUrls = computed<Record<string, string>>(() =>
  cityPreviewFormat.value === 'stories' ? slotStoryPreviewUrls.value : slotFeedPreviewUrls.value
);

const activeCityRenderedSlides = computed<File[]>(() => {
  const map = activeCityFilesMap.value;
  return includedSlots.value.map((s) => map[s.item.id]).filter((f): f is File => Boolean(f));
});

const activeReportFile = computed<File | null>(() =>
  reportPreviewFormat.value === 'stories' ? reportStoryFile.value : reportFeedFile.value
);

const activeReportPreviewUrl = computed<string>(() =>
  reportPreviewFormat.value === 'stories' ? reportStoryPreviewUrl.value : reportFeedPreviewUrl.value
);

const hasGeneratedCityCaption = computed<boolean>(() => Boolean(cityCaptionText.value.trim()));
const hasGeneratedReportCaption = computed<boolean>(() => Boolean(reportCaptionText.value.trim()));

const isReportDateRangeInvalid = computed<boolean>(() =>
  Boolean(reportStartDate.value && reportEndDate.value && reportStartDate.value > reportEndDate.value)
);

const reportPeriodSummaryLabel = computed<string>(() => {
  if (activeReportPreset.value === 'all' || (!reportStartDate.value && !reportEndDate.value)) {
    return 'Todo o período';
  }
  if (reportStartDate.value && reportEndDate.value) {
    if (reportStartDate.value === reportEndDate.value) {
      return formatDateKeyBr(reportStartDate.value);
    }
    return `${formatDateKeyBr(reportStartDate.value)} a ${formatDateKeyBr(reportEndDate.value)}`;
  }
  if (reportStartDate.value) return `A partir de ${formatDateKeyBr(reportStartDate.value)}`;
  return `Até ${formatDateKeyBr(reportEndDate.value)}`;
});

const canAdvanceReportFromStep1 = computed<boolean>(
  () => !isReportDateRangeInvalid.value && !isLoadingReport.value && !reportLoadError.value && reportStats.value.totalGeral > 0
);

const reportStep1BlockReason = computed<string>(() => {
  if (isReportDateRangeInvalid.value) return 'Corrija as datas acima para continuar.';
  if (isLoadingReport.value) return 'Aguarde o cálculo dos indicadores.';
  if (reportLoadError.value) return 'Tente carregar os dados do período novamente.';
  if (hasLoadedReport.value && reportStats.value.totalGeral <= 0) {
    return 'Selecione um período com pelo menos 1 registro para avançar.';
  }
  return '';
});

function formatTargetLabel(target: PublishTargetMode): string {
  if (target === 'stories') return 'Stories (9:16)';
  if (target === 'both') return 'Feed (4:5) + Stories (9:16)';
  return 'Feed (4:5)';
}

function formatTargetShort(target: PublishTargetMode): string {
  if (target === 'stories') return 'Stories';
  if (target === 'both') return 'Feed + Stories';
  return 'Feed';
}

const cityPublishTargetLabel = computed(() => formatTargetLabel(pendingCityPublishTarget.value));
const cityPublishTargetShort = computed(() => formatTargetShort(pendingCityPublishTarget.value));
const pendingCityIncludesStories = computed(
  () => pendingCityPublishTarget.value === 'stories' || pendingCityPublishTarget.value === 'both'
);

const reportPublishTargetLabel = computed(() => formatTargetLabel(pendingReportPublishTarget.value));
const reportPublishTargetShort = computed(() => formatTargetShort(pendingReportPublishTarget.value));
const pendingReportIncludesStories = computed(
  () => pendingReportPublishTarget.value === 'stories' || pendingReportPublishTarget.value === 'both'
);

const cityConfirmHandlesSummary = computed<string>(() => {
  const handles = [prefeituraHandleInput.value.trim(), transitoHandleInput.value.trim()]
    .filter(Boolean)
    .map((h) => `@${h.replace(/^@+/, '')}`);
  if (handles.length === 0) return 'Nenhum perfil informado';
  const list = handles.join(', ');
  if (!tagProfilesOnPhotos.value) return `${list} (apenas texto; marcação nas artes desativada)`;
  const verifiedSuffix = discoveredPrefeituraInfo.value?.verified
    ? ' · perfil principal verificado'
    : ' · não verificado nesta sessão';
  return `${list}${verifiedSuffix}`;
});

const reportConfirmStoryHandlesSummary = computed<string>(() => {
  const handles = parseReportStoryHandles().map((h) => `@${h.replace(/^@+/, '')}`);
  return handles.length > 0 ? handles.join(', ') : 'Nenhum perfil informado';
});

function cityStepMeta(num: StepNum): string {
  if (num === 1) return `${includedSlidesCount.value} ${includedSlidesCount.value === 1 ? 'arte' : 'slides'}`;
  if (num === 2) {
    const pref = prefeituraHandleInput.value.trim().replace(/^@+/, '');
    return pref ? `@${pref}` : 'Opcional';
  }
  return cityCaptionText.value.trim() ? 'Legenda pronta' : 'Só Stories ou gerar';
}

function reportStepMeta(num: StepNum): string {
  if (num === 1) return reportPeriodSummaryLabel.value;
  if (num === 2) return reportPreviewFormat.value === 'stories' ? 'Stories 9:16' : 'Feed 4:5';
  return reportCaptionText.value.trim() ? 'Legenda pronta' : 'Só Stories ou gerar';
}

function setCityStep(step: StepNum): void {
  cityStep.value = step;
  confirmingCityPublish.value = false;
  swapPickerSlotIdx.value = null;
  persistActiveCityState();
}

function setReportStep(step: StepNum): void {
  if (step > 1 && !canAdvanceReportFromStep1.value) return;
  reportStep.value = step;
  confirmingReportPublish.value = false;
}

function openCityStoriesPreview(): void {
  confirmingCityPublish.value = false;
  cityStep.value = 1;
  void switchCityPreviewFormat('stories');
}

function openReportStoriesPreview(): void {
  confirmingReportPublish.value = false;
  reportStep.value = 2;
  switchReportPreviewFormat('stories');
}

function getIncludedIndex(itemId: string): number {
  return includedSlots.value.findIndex((s) => s.item.id === itemId);
}

function getEffectiveSlotPhotoUrl(slot: CuratedSlideSlot): string {
  if (slot.selectedPhoto === 2 && slot.item.secondaryPhotoUrl) {
    return slot.item.secondaryPhotoUrl;
  }
  return slot.item.photoUrl;
}

function hasCustomCrop(slot: CuratedSlideSlot): boolean {
  const c = slot.crop;
  const rc = slot.resolvedCrop;
  return (
    Math.abs((c?.zoom || 1) - 1) > 0.01 ||
    Math.abs(c?.offsetX || 0) > 0.01 ||
    Math.abs(c?.offsetY || 0) > 0.01 ||
    Math.abs((rc?.zoom || 1) - 1) > 0.01 ||
    Math.abs(rc?.offsetX || 0) > 0.01 ||
    Math.abs(rc?.offsetY || 0) > 0.01
  );
}

function formatDateKeyBr(dateKey: string): string {
  const parts = String(dateKey || '').split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatTimeBr(iso: string): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getActiveCityStoryHandles(): string[] {
  if (!tagProfilesOnPhotos.value) return [];
  return [prefeituraHandleInput.value, transitoHandleInput.value].map((h) => h.trim()).filter(Boolean);
}

function parseReportStoryHandles(): string[] {
  const raw = reportStoryHandlesInput.value.trim();
  if (!raw) return [];
  return raw.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
}

function revokeUrlRecord(record: Record<string, string>): void {
  for (const url of Object.values(record)) {
    if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
  }
}

function revokeAllSlidePreviewUrls(): void {
  revokeUrlRecord(slotFeedPreviewUrls.value);
  revokeUrlRecord(slotStoryPreviewUrls.value);
  slotFeedPreviewUrls.value = {};
  slotFeedFiles.value = {};
  slotStoryPreviewUrls.value = {};
  slotStoryFiles.value = {};
  slotStoryUserTags.value = {};
  feedSlidesDirty.value = true;
  storySlidesDirty.value = true;
}

// ============================================================================
// RENDERIZAÇÃO DE SLIDES (F55: erro explícito em vez de catch silencioso)
// ============================================================================
async function renderCityFormatSlides(format: PreviewFormatMode): Promise<void> {
  const draft = activeCityDraft.value;
  if (!draft) return;

  const seq = ++slideRenderSeq;
  isRenderingSlides.value = true;
  cityRenderError.value = '';

  try {
    const activeIncluded = curatedSlots.value.filter((s) => s.included);
    const total = activeIncluded.length;

    if (format === 'feed') {
      const nextFiles: Record<string, File> = {};
      const nextUrls: Record<string, string> = {};

      for (let i = 0; i < activeIncluded.length; i++) {
        if (seq !== slideRenderSeq) return;
        const slot = activeIncluded[i]!;
        const item = slot.item;
        const file = await generateInstagramCarouselSlideFile({
          slideIndex: i,
          totalSlides: total,
          cidade: draft.cidade,
          estado: draft.estado,
          rua: item.rua,
          bairro: item.bairro,
          natureza: item.natureza,
          verificacao: item.verificacao,
          isResolved: item.category === 'resolvido',
          photoUrl: getEffectiveSlotPhotoUrl(slot),
          resolvedPhotoUrl: item.resolvedPhotoUrl,
          footerUrlText: cityFooterUrlInput.value,
          crop: slot.crop,
          resolvedCrop: slot.resolvedCrop
        });
        nextFiles[item.id] = file;
        nextUrls[item.id] = URL.createObjectURL(file);
      }

      if (seq !== slideRenderSeq) {
        revokeUrlRecord(nextUrls);
        return;
      }

      revokeUrlRecord(slotFeedPreviewUrls.value);
      slotFeedFiles.value = nextFiles;
      slotFeedPreviewUrls.value = nextUrls;
      feedSlidesDirty.value = false;
    } else {
      const nextFiles: Record<string, File> = {};
      const nextUrls: Record<string, string> = {};
      const nextTags: Record<string, InstagramStoryUserTagPoint[]> = {};
      const handles = getActiveCityStoryHandles();

      for (let i = 0; i < activeIncluded.length; i++) {
        if (seq !== slideRenderSeq) return;
        const slot = activeIncluded[i]!;
        const item = slot.item;
        const generated = await generateInstagramStorySlideWithTags({
          slideIndex: i,
          totalSlides: total,
          cidade: draft.cidade,
          estado: draft.estado,
          rua: item.rua,
          bairro: item.bairro,
          natureza: item.natureza,
          verificacao: item.verificacao,
          isResolved: item.category === 'resolvido',
          photoUrl: getEffectiveSlotPhotoUrl(slot),
          resolvedPhotoUrl: item.resolvedPhotoUrl,
          tagHandles: handles,
          footerUrlText: cityFooterUrlInput.value,
          crop: slot.crop,
          resolvedCrop: slot.resolvedCrop
        });
        nextFiles[item.id] = generated.file;
        nextUrls[item.id] = URL.createObjectURL(generated.file);
        nextTags[item.id] = generated.userTags;
      }

      if (seq !== slideRenderSeq) {
        revokeUrlRecord(nextUrls);
        return;
      }

      revokeUrlRecord(slotStoryPreviewUrls.value);
      slotStoryFiles.value = nextFiles;
      slotStoryPreviewUrls.value = nextUrls;
      slotStoryUserTags.value = nextTags;
      storySlidesDirty.value = false;
    }
  } catch (err) {
    if (seq === slideRenderSeq) {
      console.warn('[instagram] Erro ao renderizar prévia dos slides:', err);
      cityRenderError.value =
        'Algumas fotos não puderam ser montadas na arte. Verifique sua conexão e clique em “Tentar novamente”.';
    }
  } finally {
    if (seq === slideRenderSeq) {
      isRenderingSlides.value = false;
    }
  }
}

async function renderSingleCitySlot(slot: CuratedSlideSlot): Promise<void> {
  const draft = activeCityDraft.value;
  if (!draft || !slot.included) return;

  const activeIncluded = curatedSlots.value.filter((s) => s.included);
  const slideIdx = activeIncluded.findIndex((s) => s.item.id === slot.item.id);
  if (slideIdx < 0) return;

  const total = activeIncluded.length;
  const item = slot.item;
  cityRenderError.value = '';

  try {
    if (cityPreviewFormat.value === 'feed') {
      storySlidesDirty.value = true;
      const file = await generateInstagramCarouselSlideFile({
        slideIndex: slideIdx,
        totalSlides: total,
        cidade: draft.cidade,
        estado: draft.estado,
        rua: item.rua,
        bairro: item.bairro,
        natureza: item.natureza,
        verificacao: item.verificacao,
        isResolved: item.category === 'resolvido',
        photoUrl: getEffectiveSlotPhotoUrl(slot),
        resolvedPhotoUrl: item.resolvedPhotoUrl,
        footerUrlText: cityFooterUrlInput.value,
        crop: slot.crop,
        resolvedCrop: slot.resolvedCrop
      });
      const oldUrl = slotFeedPreviewUrls.value[item.id];
      if (oldUrl && oldUrl.startsWith('blob:')) URL.revokeObjectURL(oldUrl);
      slotFeedFiles.value = { ...slotFeedFiles.value, [item.id]: file };
      slotFeedPreviewUrls.value = { ...slotFeedPreviewUrls.value, [item.id]: URL.createObjectURL(file) };
    } else {
      feedSlidesDirty.value = true;
      const generated = await generateInstagramStorySlideWithTags({
        slideIndex: slideIdx,
        totalSlides: total,
        cidade: draft.cidade,
        estado: draft.estado,
        rua: item.rua,
        bairro: item.bairro,
        natureza: item.natureza,
        verificacao: item.verificacao,
        isResolved: item.category === 'resolvido',
        photoUrl: getEffectiveSlotPhotoUrl(slot),
        resolvedPhotoUrl: item.resolvedPhotoUrl,
        tagHandles: getActiveCityStoryHandles(),
        footerUrlText: cityFooterUrlInput.value,
        crop: slot.crop,
        resolvedCrop: slot.resolvedCrop
      });
      const oldUrl = slotStoryPreviewUrls.value[item.id];
      if (oldUrl && oldUrl.startsWith('blob:')) URL.revokeObjectURL(oldUrl);
      slotStoryFiles.value = { ...slotStoryFiles.value, [item.id]: generated.file };
      slotStoryPreviewUrls.value = { ...slotStoryPreviewUrls.value, [item.id]: URL.createObjectURL(generated.file) };
      slotStoryUserTags.value = { ...slotStoryUserTags.value, [item.id]: generated.userTags };
    }
  } catch (err) {
    console.warn('[instagram] Erro ao atualizar slide individual:', err);
    cityRenderError.value = 'Não foi possível atualizar a prévia deste slide. Tente novamente.';
  }
}

async function selectSlotPhotoIndex(slotIdx: number, photoIndex: 1 | 2): Promise<void> {
  const slot = curatedSlots.value[slotIdx];
  if (!slot || slot.selectedPhoto === photoIndex) return;
  if (photoIndex === 2 && !slot.item.secondaryPhotoUrl) return;

  slot.selectedPhoto = photoIndex;
  slot.crop = createDefaultCropState();
  markCurrentCityDirty();
  await renderSingleCitySlot(slot);
}

// Modal de recorte
function redrawCropModalCanvas(): void {
  const canvas = cropCanvasRef.value;
  if (!canvas || !cropLoadedImg) return;
  const result = drawInteractiveCropFrame(canvas, cropLoadedImg, activeWorkingCrop.value, true);
  cropMaxShiftX = result.maxShiftX;
  cropMaxShiftY = result.maxShiftY;
}

async function loadCropModalActiveImage(): Promise<void> {
  const slot = cropModalSlot.value;
  if (!slot) return;

  let targetUrl = slot.item.photoUrl;
  if (cropModalTargetSide.value === 'resolved' && slot.item.resolvedPhotoUrl) {
    targetUrl = slot.item.resolvedPhotoUrl;
  } else if (cropModalPhotoIndex.value === 2 && slot.item.secondaryPhotoUrl) {
    targetUrl = slot.item.secondaryPhotoUrl;
  }

  isLoadingCropImage.value = true;
  cropImageError.value = '';
  cropLoadedImg = null;
  try {
    cropLoadedImg = await loadImageForCanvas(targetUrl);
    await nextTick();
    redrawCropModalCanvas();
  } catch (err) {
    console.warn('[instagram] Erro ao carregar imagem no editor de recorte:', err);
    cropImageError.value = 'Não foi possível carregar a foto para ajuste. Tente novamente.';
  } finally {
    isLoadingCropImage.value = false;
  }
}

async function openCropModal(slotIdx: number): Promise<void> {
  const slot = curatedSlots.value[slotIdx];
  if (!slot) return;

  swapPickerSlotIdx.value = null;
  cropModalSlotIdx.value = slotIdx;
  cropModalPhotoIndex.value = slot.selectedPhoto;
  cropModalTargetSide.value = 'main';
  cropModalWorkingMain.value = { ...slot.crop };
  cropModalWorkingResolved.value = { ...slot.resolvedCrop };

  await nextTick();
  await loadCropModalActiveImage();
}

function closeCropModal(): void {
  isDraggingCropCanvas.value = false;
  cropModalSlotIdx.value = -1;
  cropImageError.value = '';
  cropLoadedImg = null;
}

async function switchCropModalPhotoIndex(photoIndex: 1 | 2): Promise<void> {
  const slot = cropModalSlot.value;
  if (!slot || cropModalPhotoIndex.value === photoIndex) return;
  if (photoIndex === 2 && !slot.item.secondaryPhotoUrl) return;
  cropModalPhotoIndex.value = photoIndex;
  cropModalWorkingMain.value = createDefaultCropState();
  await loadCropModalActiveImage();
}

async function switchCropModalSide(side: 'main' | 'resolved'): Promise<void> {
  if (cropModalTargetSide.value === side) return;
  cropModalTargetSide.value = side;
  await loadCropModalActiveImage();
}

function resetCropModalCurrent(): void {
  if (cropModalTargetSide.value === 'resolved') {
    cropModalWorkingResolved.value = createDefaultCropState();
  } else {
    cropModalWorkingMain.value = createDefaultCropState();
  }
  redrawCropModalCanvas();
}

function setActiveWorkingCrop(patch: Partial<NormalizedCropState>): void {
  const current = activeWorkingCrop.value;
  const next: NormalizedCropState = {
    zoom: patch.zoom !== undefined ? Math.min(3, Math.max(1, Number(patch.zoom) || 1)) : current.zoom,
    offsetX: patch.offsetX !== undefined ? Math.min(1, Math.max(-1, Number(patch.offsetX) || 0)) : current.offsetX,
    offsetY: patch.offsetY !== undefined ? Math.min(1, Math.max(-1, Number(patch.offsetY) || 0)) : current.offsetY
  };
  if (cropModalTargetSide.value === 'resolved') cropModalWorkingResolved.value = next;
  else cropModalWorkingMain.value = next;
  redrawCropModalCanvas();
}

function onCropZoomSliderInput(event: Event): void {
  setActiveWorkingCrop({ zoom: Number((event.target as HTMLInputElement).value) });
}

function onCropOffsetXSliderInput(event: Event): void {
  const val = Number((event.target as HTMLInputElement).value);
  const current = activeWorkingCrop.value;
  const nextZoom = cropMaxShiftX < 2 && Math.abs(val) > 0.02 ? Math.max(current.zoom, 1.2) : current.zoom;
  setActiveWorkingCrop({ zoom: nextZoom, offsetX: val });
}

function onCropOffsetYSliderInput(event: Event): void {
  const val = Number((event.target as HTMLInputElement).value);
  const current = activeWorkingCrop.value;
  const nextZoom = cropMaxShiftY < 2 && Math.abs(val) > 0.02 ? Math.max(current.zoom, 1.2) : current.zoom;
  setActiveWorkingCrop({ zoom: nextZoom, offsetY: val });
}

function onCropPointerDown(event: PointerEvent): void {
  const canvas = cropCanvasRef.value;
  if (!canvas || !cropLoadedImg) return;
  isDraggingCropCanvas.value = true;
  dragStartClientX = event.clientX;
  dragStartClientY = event.clientY;
  dragStartOffsetX = activeWorkingCrop.value.offsetX;
  dragStartOffsetY = activeWorkingCrop.value.offsetY;
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch {}
}

function onCropPointerMove(event: PointerEvent): void {
  if (!isDraggingCropCanvas.value) return;
  const canvas = cropCanvasRef.value;
  if (!canvas || !cropLoadedImg) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dxScreen = event.clientX - dragStartClientX;
  const dyScreen = event.clientY - dragStartClientY;
  let currentZoom = activeWorkingCrop.value.zoom;
  if ((cropMaxShiftX < 2 && Math.abs(dxScreen) > 8) || (cropMaxShiftY < 2 && Math.abs(dyScreen) > 8)) {
    currentZoom = Math.max(currentZoom, 1.2);
    setActiveWorkingCrop({ zoom: currentZoom });
  }
  const scaleToScreenX = rect.width / (canvas.width || 1);
  const scaleToScreenY = rect.height / (canvas.height || 1);
  const maxShiftScreenX = cropMaxShiftX * scaleToScreenX;
  const maxShiftScreenY = cropMaxShiftY * scaleToScreenY;

  setActiveWorkingCrop({
    zoom: currentZoom,
    offsetX: maxShiftScreenX > 1 ? dragStartOffsetX + dxScreen / maxShiftScreenX : dragStartOffsetX,
    offsetY: maxShiftScreenY > 1 ? dragStartOffsetY + dyScreen / maxShiftScreenY : dragStartOffsetY
  });
}

function onCropPointerUp(event: PointerEvent): void {
  if (!isDraggingCropCanvas.value) return;
  isDraggingCropCanvas.value = false;
  try {
    cropCanvasRef.value?.releasePointerCapture(event.pointerId);
  } catch {}
}

function onCropWheel(event: WheelEvent): void {
  if (!cropLoadedImg) return;
  const delta = event.deltaY < 0 ? 0.08 : -0.08;
  setActiveWorkingCrop({ zoom: activeWorkingCrop.value.zoom + delta });
}

async function applyCropModalChanges(): Promise<void> {
  const slot = cropModalSlot.value;
  if (!slot || isApplyingCrop.value) return;
  isApplyingCrop.value = true;
  try {
    slot.selectedPhoto = cropModalPhotoIndex.value;
    slot.crop = { ...cropModalWorkingMain.value };
    slot.resolvedCrop = { ...cropModalWorkingResolved.value };
    markCurrentCityDirty();
    await renderSingleCitySlot(slot);
    closeCropModal();
  } finally {
    isApplyingCrop.value = false;
  }
}

async function renderActiveCitySlides(): Promise<void> {
  feedSlidesDirty.value = true;
  storySlidesDirty.value = true;
  await renderCityFormatSlides(cityPreviewFormat.value);
}

async function switchCityPreviewFormat(nextFormat: PreviewFormatMode): Promise<void> {
  if (nextFormat === 'stories') {
    hasPreviewedCityStories.value = true;
    persistActiveCityState();
  }
  if (cityPreviewFormat.value === nextFormat) return;
  cityPreviewFormat.value = nextFormat;
  if (nextFormat === 'stories' && storySlidesDirty.value) {
    await renderCityFormatSlides('stories');
  } else if (nextFormat === 'feed' && feedSlidesDirty.value) {
    await renderCityFormatSlides('feed');
  }
}

function handleCityHandlesChanged(): void {
  socialSaveFeedback.value = '';
  storySlidesDirty.value = true;
  markCurrentCityDirty();
  if (cityPreviewFormat.value === 'stories') {
    if (cityStoryDebounceTimer) clearTimeout(cityStoryDebounceTimer);
    cityStoryDebounceTimer = setTimeout(() => {
      void renderCityFormatSlides('stories');
    }, 280);
  }
}

function handleCityFooterChanged(): void {
  saveMulteiFooterPrefs({ cityFooterUrl: cityFooterUrlInput.value });
  feedSlidesDirty.value = true;
  storySlidesDirty.value = true;
  if (cityFooterDebounceTimer) clearTimeout(cityFooterDebounceTimer);
  cityFooterDebounceTimer = setTimeout(() => {
    void renderCityFormatSlides(cityPreviewFormat.value);
  }, 300);
}

function handleCityCaptionInput(): void {
  markCurrentCityDirty();
}

function undoCityCaption(): void {
  if (previousCityCaption.value === null) return;
  cityCaptionText.value = previousCityCaption.value;
  previousCityCaption.value = null;
  markCurrentCityDirty();
}

// F57: leitura imutável do pool de ocorrências da categoria + seletor inline
function getPoolForCategory(
  draft: InstagramDailyCityDraft,
  category: 'resolvido' | 'transito' | 'mobilidade'
): InstagramDraftCandidateItem[] {
  const source =
    category === 'resolvido'
      ? draft.poolResolvidos
      : category === 'transito'
        ? draft.poolTransito
        : draft.poolMobilidade;
  const seen = new Set<string>();
  const combined: InstagramDraftCandidateItem[] = [];
  for (const item of [...draft.selectedItems, ...source]) {
    if (item.category !== category || seen.has(item.id)) continue;
    seen.add(item.id);
    combined.push(item);
  }
  return combined;
}

function getSwapCandidatesForSlot(slotIdx: number): InstagramDraftCandidateItem[] {
  const draft = activeCityDraft.value;
  const target = curatedSlots.value[slotIdx];
  if (!draft || !target) return [];
  const usedIds = new Set(curatedSlots.value.map((s) => s.item.id));
  return getPoolForCategory(draft, target.item.category).filter((p) => !usedIds.has(p.id));
}

function toggleSwapPicker(slotIdx: number): void {
  swapPickerSlotIdx.value = swapPickerSlotIdx.value === slotIdx ? null : slotIdx;
}

async function replaceSlotWithCandidate(
  slotIdx: number,
  replacement: InstagramDraftCandidateItem
): Promise<void> {
  const target = curatedSlots.value[slotIdx];
  if (!target) return;
  curatedSlots.value[slotIdx] = {
    item: replacement,
    included: target.included,
    selectedPhoto: 1,
    crop: createDefaultCropState(),
    resolvedCrop: createDefaultCropState()
  };
  swapPickerSlotIdx.value = null;
  markCurrentCityDirty();
  await renderActiveCitySlides();
}

async function toggleSlideIncluded(slotIdx: number): Promise<void> {
  const slot = curatedSlots.value[slotIdx];
  if (!slot) return;
  if (slot.included && includedSlidesCount.value <= 1) return;
  slot.included = !slot.included;
  markCurrentCityDirty();
  await renderActiveCitySlides();
}

async function promoteSlideToCover(slotIdx: number): Promise<void> {
  if (slotIdx <= 0 || slotIdx >= curatedSlots.value.length) return;
  const [picked] = curatedSlots.value.splice(slotIdx, 1);
  if (!picked) return;
  picked.included = true;
  curatedSlots.value.unshift(picked);
  swapPickerSlotIdx.value = null;
  markCurrentCityDirty();
  await renderActiveCitySlides();
}

function downloadSingleSlide(itemId: string): void {
  const file = activeCityFilesMap.value[itemId];
  if (file) downloadGeneratedCardFile(file);
}

// F70: aviso antes de múltiplos downloads sequenciais
function downloadAllRenderedSlides(): void {
  const files = activeCityRenderedSlides.value;
  if (files.length === 0) return;
  if (files.length > 1) {
    multiDownloadNotice.value = `Iniciando o download de ${files.length} arquivos. Se o navegador pedir permissão para vários downloads, clique em “Permitir”.`;
    if (multiDownloadTimer) clearTimeout(multiDownloadTimer);
    multiDownloadTimer = setTimeout(() => {
      multiDownloadNotice.value = '';
      multiDownloadTimer = null;
    }, 6500);
  }
  files.forEach((file, idx) => {
    setTimeout(() => downloadGeneratedCardFile(file), idx * 220);
  });
}

async function callAdminInstagramApi<T>(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<T> {
  const idToken = await getCurrentMulteiAdminIdToken();
  return await $fetch<T>(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`
    },
    body: payload
  });
}

async function discoverOrValidateHandles(useManualInputs: boolean): Promise<void> {
  const draft = activeCityDraft.value;
  if (!draft) return;

  isDiscoveringSocial.value = true;
  discoveredPrefeituraInfo.value = null;

  try {
    const res = await callAdminInstagramApi<{
      ok: boolean;
      prefeitura: DiscoveredSocialPreview | null;
      transito: DiscoveredSocialPreview | null;
    }>('/api/multei/instagram/discover', {
      cidade: draft.cidade,
      estado: draft.estado,
      manualPrefeitura: useManualInputs ? prefeituraHandleInput.value : '',
      manualTransito: useManualInputs ? transitoHandleInput.value : ''
    });

    let changed = false;
    if (res.prefeitura) {
      discoveredPrefeituraInfo.value = res.prefeitura;
      if (res.prefeitura.username && !useManualInputs) {
        prefeituraHandleInput.value = res.prefeitura.username;
        changed = true;
      }
    }
    if (res.transito?.username && !useManualInputs && !transitoHandleInput.value) {
      transitoHandleInput.value = res.transito.username;
      changed = true;
    }
    if (changed) handleCityHandlesChanged();
  } catch (err: any) {
    await showFeedback({
      type: 'error',
      title: 'Não foi possível consultar o perfil no Instagram',
      message: translateInstagramError(err, 'Tente novamente em instantes ou preencha o @ manualmente.')
    });
  } finally {
    isDiscoveringSocial.value = false;
  }
}

async function saveHandlesForCity(): Promise<void> {
  const draft = activeCityDraft.value;
  if (!draft || !prefeituraHandleInput.value.trim()) return;

  isSavingSocial.value = true;
  socialSaveFeedback.value = '';
  try {
    const saved = await saveMulteiCitySocialProfile({
      cidade: draft.cidade,
      estado: draft.estado,
      instagramPrefeitura: prefeituraHandleInput.value,
      instagramTransito: transitoHandleInput.value,
      prefeituraName: discoveredPrefeituraInfo.value?.name,
      prefeituraFollowers: discoveredPrefeituraInfo.value?.followersCount,
      prefeituraPicUrl: discoveredPrefeituraInfo.value?.profilePictureUrl,
      updatedBy: props.adminEmail
    });
    draft.citySocial = saved;
    prefeituraHandleInput.value = saved.instagramPrefeitura;
    transitoHandleInput.value = saved.instagramTransito || '';
    persistActiveCityState();
    socialSaveFeedback.value = `Perfis salvos para ${draft.cidade}/${draft.estado}.`;
    shared?.announceSr(socialSaveFeedback.value);
    if (socialSaveTimer) clearTimeout(socialSaveTimer);
    socialSaveTimer = setTimeout(() => {
      socialSaveFeedback.value = '';
      socialSaveTimer = null;
    }, 4500);
  } catch (err: any) {
    await showFeedback({
      type: 'error',
      title: 'Não foi possível salvar os perfis da cidade',
      message: translateInstagramError(err, 'Verifique sua conexão e tente novamente.')
    });
  } finally {
    isSavingSocial.value = false;
  }
}

async function generateCityCaption(forceNewVariation = false): Promise<void> {
  const draft = activeCityDraft.value;
  if (!draft || isRenderingSlides.value || includedSlidesCount.value < 1) return;
  if (!forceNewVariation && cityCaptionText.value.trim()) return;

  isGeneratingCaption.value = true;
  try {
    const res = await callAdminInstagramApi<{ ok: boolean; caption: string }>(
      '/api/multei/instagram/caption',
      {
        mode: 'city_daily',
        cidade: draft.cidade,
        estado: draft.estado,
        totalDia: draft.totalDia,
        resolvidosDia: draft.resolvidosDia,
        transitoDia: draft.transitoDia,
        mobilidadeDia: draft.mobilidadeDia,
        bairros: draft.bairrosDia,
        instagramPrefeitura: prefeituraHandleInput.value,
        instagramTransito: transitoHandleInput.value,
        ctaUrl: cityFooterUrlInput.value,
        variationSeed: ++captionVariationCounter
      }
    );
    if (cityCaptionText.value.trim() && res.caption) {
      previousCityCaption.value = cityCaptionText.value;
    }
    cityCaptionText.value = res.caption || '';
    markCurrentCityDirty();
  } catch (err: any) {
    await showFeedback({
      type: 'error',
      title: 'Não foi possível gerar a legenda',
      message: translateInstagramError(err, 'Você pode tentar novamente ou escrever a legenda manualmente.')
    });
  } finally {
    isGeneratingCaption.value = false;
  }
}

async function selectCityDraft(cityKey: string, opts?: { ignoreSaved?: boolean }): Promise<void> {
  if (selectedCityKey.value && selectedCityKey.value !== cityKey && !opts?.ignoreSaved) {
    persistActiveCityState();
  }

  selectedCityKey.value = cityKey;
  confirmingCityPublish.value = false;
  discoveredPrefeituraInfo.value = null;
  socialSaveFeedback.value = '';
  swapPickerSlotIdx.value = null;
  cityRenderError.value = '';
  closeCropModal();

  const draft = activeCityDraft.value;
  if (!draft) return;

  const saved = !opts?.ignoreSaved ? cityDraftStates.get(cityKey) : undefined;
  const availableIds = new Set([
    ...draft.selectedItems.map((i) => i.id),
    ...draft.poolResolvidos.map((i) => i.id),
    ...draft.poolTransito.map((i) => i.id),
    ...draft.poolMobilidade.map((i) => i.id)
  ]);

  if (saved && saved.dateKey === draft.dateKey && saved.slots.some((s) => availableIds.has(s.item.id))) {
    curatedSlots.value = cloneSlots(saved.slots.filter((s) => availableIds.has(s.item.id)));
    prefeituraHandleInput.value = saved.prefeitura;
    transitoHandleInput.value = saved.transito;
    tagProfilesOnPhotos.value = saved.tagOnPhotos;
    cityCaptionText.value = saved.caption;
    previousCityCaption.value = saved.previousCaption;
    cityStep.value = saved.step;
    hasPreviewedCityStories.value = saved.previewedStories;
    currentCityDirty.value = saved.dirty;
  } else {
    curatedSlots.value = draft.selectedItems.map((item) => ({
      item,
      included: true,
      selectedPhoto: 1,
      crop: createDefaultCropState(),
      resolvedCrop: createDefaultCropState()
    }));
    prefeituraHandleInput.value = draft.citySocial?.instagramPrefeitura || '';
    transitoHandleInput.value = draft.citySocial?.instagramTransito || '';
    tagProfilesOnPhotos.value = true;
    cityCaptionText.value = '';
    previousCityCaption.value = null;
    cityStep.value = 1;
    hasPreviewedCityStories.value = cityPreviewFormat.value === 'stories';
    currentCityDirty.value = false;
  }

  revokeAllSlidePreviewUrls();
  if (curatedSlots.value.length > 0) {
    void renderCityFormatSlides(cityPreviewFormat.value);
  }
}

async function loadDailyDrafts(opts?: { preserveUnsaved?: boolean }): Promise<void> {
  isLoadingDaily.value = true;
  dailyLoadError.value = '';
  try {
    const result = await fetchInstagramDailyDraftsForAdmin();
    todayDateKey.value = result.todayDateKey;
    hasNewDayAvailable.value = false;
    dailyDrafts.value = result.drafts;

    if (result.drafts.length > 0) {
      const stillExists = result.drafts.some((d) => d.cityKey === selectedCityKey.value);
      const nextKey = stillExists ? selectedCityKey.value : result.drafts[0]!.cityKey;
      await selectCityDraft(nextKey, { ignoreSaved: opts?.preserveUnsaved === false });
    } else {
      selectedCityKey.value = '';
      curatedSlots.value = [];
      currentCityDirty.value = false;
      revokeAllSlidePreviewUrls();
    }
  } catch (err: any) {
    dailyLoadError.value = translateInstagramError(
      err,
      'Verifique sua conexão e tente atualizar em instantes.'
    );
  } finally {
    isLoadingDaily.value = false;
  }
}

async function reloadForNewDay(): Promise<void> {
  cityDraftStates.clear();
  dirtyCitiesVersion.value++;
  currentCityDirty.value = false;
  await loadDailyDrafts({ preserveUnsaved: false });
}

async function promptCityPublish(target: PublishTargetMode, event?: Event): Promise<void> {
  cityPublishReturnFocusEl = (event?.currentTarget as HTMLElement | null) || null;
  pendingCityPublishTarget.value = target;
  confirmingCityPublish.value = true;
  await nextTick();
  cityConfirmCancelBtnRef.value?.focus();
}

async function cancelCityPublishConfirm(): Promise<void> {
  confirmingCityPublish.value = false;
  await nextTick();
  const el = cityPublishReturnFocusEl;
  cityPublishReturnFocusEl = null;
  if (el && el.isConnected) el.focus();
}

function resolveValidPublishTarget(
  candidate: unknown,
  fallback: PublishTargetMode
): PublishTargetMode {
  return candidate === 'feed' || candidate === 'stories' || candidate === 'both'
    ? candidate
    : fallback;
}

async function executeCityPublish(overrideTarget?: PublishTargetMode): Promise<void> {
  const draft = activeCityDraft.value;
  const target = resolveValidPublishTarget(overrideTarget, pendingCityPublishTarget.value);
  if (!draft || includedSlidesCount.value < 1 || isPublishing.value) return;
  if ((target === 'feed' || target === 'both') && !cityCaptionText.value.trim()) return;

  isPublishing.value = true;
  publishStepLabel.value = 'Preparando imagens...';
  feedbackBanner.value = null;
  const uploadedStagingPaths: string[] = [];
  let feedSucceeded = false;
  let storiesSucceeded = false;
  let feedPermalink = 'https://www.instagram.com/pcdvale/';
  let lastPermalink = 'https://www.instagram.com/pcdvale/';

  try {
    if (prefeituraHandleInput.value.trim()) {
      try {
        const savedSocial = await saveMulteiCitySocialProfile({
          cidade: draft.cidade,
          estado: draft.estado,
          instagramPrefeitura: prefeituraHandleInput.value,
          instagramTransito: transitoHandleInput.value,
          prefeituraName: discoveredPrefeituraInfo.value?.name,
          prefeituraFollowers: discoveredPrefeituraInfo.value?.followersCount,
          prefeituraPicUrl: discoveredPrefeituraInfo.value?.profilePictureUrl,
          updatedBy: props.adminEmail
        });
        draft.citySocial = savedSocial;
      } catch {}
    }

    const publishedIds = includedSlots.value.map((s) => s.item.id);

    if (target === 'feed' || target === 'both') {
      if (feedSlidesDirty.value) {
        await renderCityFormatSlides('feed');
      }
      const feedFiles = includedSlots.value
        .map((s) => slotFeedFiles.value[s.item.id])
        .filter((f): f is File => Boolean(f));
      if (feedFiles.length < 1) {
        throw new Error('feed-files-missing');
      }

      publishStepLabel.value = `Enviando ${feedFiles.length} arte(s) do Feed...`;
      const feedStaging = await uploadTemporaryInstagramStagingSlides(
        feedFiles,
        `feed_${draft.estado}_${draft.cidade}`
      );
      uploadedStagingPaths.push(...feedStaging.storagePaths);

      publishStepLabel.value = 'Publicando no Feed (@pcdvale)...';
      const feedUserTags: Array<{ username: string; x: number; y: number }> = [];
      if (tagProfilesOnPhotos.value) {
        if (prefeituraHandleInput.value.trim()) {
          feedUserTags.push({ username: prefeituraHandleInput.value.trim(), x: 0.35, y: 0.88 });
        }
        if (transitoHandleInput.value.trim()) {
          feedUserTags.push({ username: transitoHandleInput.value.trim(), x: 0.65, y: 0.88 });
        }
      }

      const feedRes = await callAdminInstagramApi<{
        ok: boolean;
        mediaId: string;
        permalink: string;
        tagsApplied: boolean;
      }>('/api/multei/instagram/publish', {
        placement: 'feed',
        imageUrls: feedStaging.downloadUrls,
        caption: cityCaptionText.value,
        userTags: feedUserTags
      });

      feedSucceeded = true;
      feedPermalink = feedRes.permalink || feedPermalink;
      lastPermalink = feedPermalink;

      await saveMulteiInstagramPublishedPost({
        dateKey: draft.dateKey,
        mode: 'city_daily',
        cidade: draft.cidade,
        estado: draft.estado,
        itemIds: publishedIds,
        instagramMediaId: feedRes.mediaId,
        permalink: feedRes.permalink,
        caption: cityCaptionText.value,
        publishedBy: props.adminEmail
      });
    }

    if (target === 'stories' || target === 'both') {
      if (storySlidesDirty.value) {
        await renderCityFormatSlides('stories');
      }
      const storyFiles = includedSlots.value
        .map((s) => slotStoryFiles.value[s.item.id])
        .filter((f): f is File => Boolean(f));
      if (storyFiles.length < 1) {
        throw new Error('story-files-missing');
      }

      const perSlideUserTags = includedSlots.value.map((s) => slotStoryUserTags.value[s.item.id] || []);

      publishStepLabel.value = `Enviando ${storyFiles.length} Story(ies)...`;
      const storyStaging = await uploadTemporaryInstagramStagingSlides(
        storyFiles,
        `story_${draft.estado}_${draft.cidade}`
      );
      uploadedStagingPaths.push(...storyStaging.storagePaths);

      publishStepLabel.value = 'Publicando nos Stories (@pcdvale)...';
      const storyRes = await callAdminInstagramApi<{
        ok: boolean;
        mediaId: string;
        mediaIds?: string[];
        permalink: string;
        tagsApplied: boolean;
      }>('/api/multei/instagram/publish', {
        placement: 'stories',
        imageUrls: storyStaging.downloadUrls,
        caption: '',
        perSlideUserTags
      });

      storiesSucceeded = true;

      if (target === 'stories' && storyRes.permalink) {
        lastPermalink = storyRes.permalink;
      }

      await saveMulteiInstagramPublishedPost({
        dateKey: draft.dateKey,
        mode: 'city_story',
        cidade: draft.cidade,
        estado: draft.estado,
        itemIds: publishedIds,
        instagramMediaId: storyRes.mediaId,
        permalink: storyRes.permalink,
        caption: '',
        publishedBy: props.adminEmail
      });
    }

    if (!feedSucceeded && !storiesSucceeded) {
      throw new Error('instagram-publish-no-target');
    }

    confirmingCityPublish.value = false;
    cityDraftStates.delete(draft.cityKey);
    dirtyCitiesVersion.value++;
    currentCityDirty.value = false;

    await showFeedback({
      type: 'success',
      title: `Publicado em @pcdvale: ${draft.cidade} - ${draft.estado}`,
      message:
        target === 'both'
          ? `Publicado no Feed e nos Stories (${publishedIds.length} arte(s)).`
          : target === 'stories'
            ? `${publishedIds.length} Story(ies) publicado(s).`
            : `${publishedIds.length} ${publishedIds.length === 1 ? 'imagem publicada' : 'slides publicados em carrossel'} no Feed.`,
      permalink: lastPermalink
    });

    await loadDailyDrafts({ preserveUnsaved: true });
  } catch (err: any) {
    confirmingCityPublish.value = false;
    // F24: recuperação de falha parcial quando Feed funcionou mas Stories falhou
    if (target === 'both' && feedSucceeded) {
      await showFeedback({
        type: 'error',
        title: 'Feed publicado, mas houve falha nos Stories',
        message:
          'A publicação no Feed já está no ar em @pcdvale. Use o botão abaixo para tentar enviar apenas os Stories, sem duplicar o post no Feed.',
        permalink: feedPermalink,
        retryStoriesScope: 'city'
      });
    } else {
      await showFeedback({
        type: 'error',
        title: 'Não foi possível concluir a publicação',
        message: translateInstagramError(err, 'Verifique sua conexão e tente novamente em instantes.')
      });
    }
  } finally {
    if (uploadedStagingPaths.length > 0) {
      await deleteTemporaryInstagramStagingSlides(uploadedStagingPaths);
    }
    isPublishing.value = false;
    publishStepLabel.value = 'Publicando...';
  }
}

// ============================================================================
// LÓGICA MODO 2: RELATÓRIO POR PERÍODO
// ============================================================================
function computeDateKeyDaysAgo(daysAgo: number): string {
  const ms = Date.now() - daysAgo * 24 * 60 * 60 * 1000;
  return getBrazilDateKey(ms);
}

async function applyReportPreset(preset: ReportPresetId): Promise<void> {
  activeReportPreset.value = preset;
  const today = getBrazilDateKey();

  if (preset === 'today') {
    reportStartDate.value = today;
    reportEndDate.value = today;
  } else if (preset === 'last7') {
    reportStartDate.value = computeDateKeyDaysAgo(6);
    reportEndDate.value = today;
  } else if (preset === 'last30') {
    reportStartDate.value = computeDateKeyDaysAgo(29);
    reportEndDate.value = today;
  } else if (preset === 'thisMonth') {
    reportStartDate.value = `${today.slice(0, 7)}-01`;
    reportEndDate.value = today;
  } else if (preset === 'all') {
    reportStartDate.value = '';
    reportEndDate.value = '';
  }

  if (!reportTitleText.value.trim()) {
    reportTitleText.value = 'Cidades mais acessíveis acontecem aqui';
  }

  await refreshGeneralReportData();
}

async function handleCustomReportDatesChange(): Promise<void> {
  activeReportPreset.value = 'custom';
  if (isReportDateRangeInvalid.value) {
    reportLoadError.value = '';
    return;
  }
  await refreshGeneralReportData();
}

async function renderGeneralReportCardNow(): Promise<void> {
  if (reportStats.value.totalGeral <= 0) {
    reportFeedFile.value = null;
    reportStoryFile.value = null;
    reportRenderError.value = '';
    return;
  }
  isRenderingReportCard.value = true;
  reportRenderError.value = '';
  try {
    const baseOpts = {
      title: reportTitleText.value || 'Cidades mais acessíveis acontecem aqui',
      totalGeral: reportStats.value.totalGeral,
      cidadesCount: reportStats.value.cidadesCount,
      infracoesTransito: reportStats.value.infracoesTransito,
      mobilidadeUrbana: reportStats.value.mobilidadeUrbana,
      resolvidos: reportStats.value.resolvidos,
      footerMessageText: reportFooterMessageInput.value,
      footerUrlText: reportFooterUrlInput.value
    };

    const [feedFile, storyBuilt] = await Promise.all([
      generateInstagramGeneralReportFile(baseOpts),
      generateInstagramGeneralReportStoryWithTags({
        ...baseOpts,
        tagHandles: parseReportStoryHandles()
      })
    ]);

    if (reportFeedPreviewUrl.value && reportFeedPreviewUrl.value.startsWith('blob:')) {
      URL.revokeObjectURL(reportFeedPreviewUrl.value);
    }
    if (reportStoryPreviewUrl.value && reportStoryPreviewUrl.value.startsWith('blob:')) {
      URL.revokeObjectURL(reportStoryPreviewUrl.value);
    }

    reportFeedFile.value = feedFile;
    reportFeedPreviewUrl.value = URL.createObjectURL(feedFile);
    reportStoryFile.value = storyBuilt.file;
    reportStoryPreviewUrl.value = URL.createObjectURL(storyBuilt.file);
    reportStoryUserTags.value = storyBuilt.userTags;
  } catch (err) {
    console.warn('[instagram] Erro ao renderizar arte do relatório:', err);
    reportFeedFile.value = null;
    reportStoryFile.value = null;
    reportRenderError.value = 'Não foi possível montar a imagem do relatório. Clique em “Tentar novamente”.';
  } finally {
    isRenderingReportCard.value = false;
  }
}

function scheduleRenderGeneralReportCard(): void {
  if (reportStats.value.totalGeral <= 0) return;
  isRenderingReportCard.value = true;
  if (reportRenderDebounceTimer) clearTimeout(reportRenderDebounceTimer);
  reportRenderDebounceTimer = setTimeout(() => {
    void renderGeneralReportCardNow();
  }, 250);
}

function handleReportTextChanged(): void {
  isReportDirty.value = true;
  scheduleRenderGeneralReportCard();
}

function handleReportFooterChanged(): void {
  saveMulteiFooterPrefs({
    reportFooterMessage: reportFooterMessageInput.value,
    reportFooterUrl: reportFooterUrlInput.value
  });
  scheduleRenderGeneralReportCard();
}

function switchReportPreviewFormat(nextFormat: PreviewFormatMode): void {
  reportPreviewFormat.value = nextFormat;
  if (nextFormat === 'stories') hasPreviewedReportStories.value = true;
}

function handleReportCaptionInput(): void {
  isReportDirty.value = Boolean(reportCaptionText.value.trim());
}

function undoReportCaption(): void {
  if (previousReportCaption.value === null) return;
  reportCaptionText.value = previousReportCaption.value;
  previousReportCaption.value = null;
}

async function generateReportCaption(): Promise<void> {
  if (isRenderingReportCard.value || isLoadingReport.value || reportStats.value.totalGeral <= 0) return;
  isGeneratingReportCaption.value = true;
  try {
    const periodLabel =
      reportStartDate.value && reportEndDate.value
        ? `${formatDateKeyBr(reportStartDate.value)} a ${formatDateKeyBr(reportEndDate.value)}`
        : 'Acumulado geral';

    const res = await callAdminInstagramApi<{ ok: boolean; caption: string }>(
      '/api/multei/instagram/caption',
      {
        mode: 'general_report',
        periodTitle: reportTitleText.value || 'Cidades mais acessíveis acontecem aqui',
        periodLabel,
        totalGeral: reportStats.value.totalGeral,
        cidadesCount: reportStats.value.cidadesCount,
        infracoesTransito: reportStats.value.infracoesTransito,
        mobilidadeUrbana: reportStats.value.mobilidadeUrbana,
        resolvidos: reportStats.value.resolvidos,
        topCities: reportStats.value.topCities,
        ctaUrl: reportFooterUrlInput.value,
        variationSeed: ++captionVariationCounter
      }
    );
    if (reportCaptionText.value.trim() && res.caption) {
      previousReportCaption.value = reportCaptionText.value;
    }
    reportCaptionText.value = res.caption || '';
    reportCaptionOutdated.value = false;
    isReportDirty.value = true;
  } catch (err: any) {
    await showFeedback({
      type: 'error',
      title: 'Não foi possível gerar a legenda do relatório',
      message: translateInstagramError(err, 'Você pode tentar novamente ou escrever a legenda manualmente.')
    });
  } finally {
    isGeneratingReportCaption.value = false;
  }
}

// F56: preserva a legenda já escrita ao mudar o período, sinalizando aviso de desatualização
async function refreshGeneralReportData(): Promise<void> {
  if (isReportDateRangeInvalid.value) return;
  isLoadingReport.value = true;
  reportLoadError.value = '';
  reportRenderError.value = '';
  confirmingReportPublish.value = false;
  reportFeedFile.value = null;
  reportStoryFile.value = null;
  if (reportCaptionText.value.trim()) {
    reportCaptionOutdated.value = true;
  }
  try {
    reportStats.value = await fetchInstagramGeneralReportForPeriod(
      reportStartDate.value,
      reportEndDate.value
    );
    hasLoadedReport.value = true;
    await renderGeneralReportCardNow();
  } catch (err: any) {
    reportLoadError.value = translateInstagramError(
      err,
      'Não foi possível consultar os indicadores deste período. Tente novamente.'
    );
  } finally {
    isLoadingReport.value = false;
  }
}

function downloadReportCard(): void {
  if (activeReportFile.value) downloadGeneratedCardFile(activeReportFile.value);
}

async function promptReportPublish(target: PublishTargetMode, event?: Event): Promise<void> {
  reportPublishReturnFocusEl = (event?.currentTarget as HTMLElement | null) || null;
  pendingReportPublishTarget.value = target;
  confirmingReportPublish.value = true;
  await nextTick();
  reportConfirmCancelBtnRef.value?.focus();
}

async function cancelReportPublishConfirm(): Promise<void> {
  confirmingReportPublish.value = false;
  await nextTick();
  const el = reportPublishReturnFocusEl;
  reportPublishReturnFocusEl = null;
  if (el && el.isConnected) el.focus();
}

async function executeReportPublish(overrideTarget?: PublishTargetMode): Promise<void> {
  const target = resolveValidPublishTarget(overrideTarget, pendingReportPublishTarget.value);
  if (isPublishing.value || reportStats.value.totalGeral <= 0) return;
  if ((target === 'feed' || target === 'both') && !reportCaptionText.value.trim()) return;

  isPublishing.value = true;
  publishStepLabel.value = 'Preparando arte do relatório...';
  feedbackBanner.value = null;
  const stagingPaths: string[] = [];
  let feedSucceeded = false;
  let storiesSucceeded = false;
  let feedPermalink = 'https://www.instagram.com/pcdvale/';
  let lastPermalink = 'https://www.instagram.com/pcdvale/';

  try {
    await renderGeneralReportCardNow();

    if (target === 'feed' || target === 'both') {
      if (!reportFeedFile.value) throw new Error('report-feed-missing');

      publishStepLabel.value = 'Enviando arte do Feed...';
      const feedStaging = await uploadTemporaryInstagramStagingSlides(
        [reportFeedFile.value],
        'relatorio_feed'
      );
      stagingPaths.push(...feedStaging.storagePaths);

      publishStepLabel.value = 'Publicando relatório no Feed...';
      const feedRes = await callAdminInstagramApi<{
        ok: boolean;
        mediaId: string;
        permalink: string;
      }>('/api/multei/instagram/publish', {
        placement: 'feed',
        imageUrls: feedStaging.downloadUrls,
        caption: reportCaptionText.value,
        userTags: []
      });

      feedSucceeded = true;
      feedPermalink = feedRes.permalink || feedPermalink;
      lastPermalink = feedPermalink;

      await saveMulteiInstagramPublishedPost({
        dateKey: getBrazilDateKey(),
        mode: 'general_report',
        itemIds: [],
        instagramMediaId: feedRes.mediaId,
        permalink: feedRes.permalink,
        caption: reportCaptionText.value,
        publishedBy: props.adminEmail
      });
    }

    if (target === 'stories' || target === 'both') {
      if (!reportStoryFile.value) throw new Error('report-story-missing');

      publishStepLabel.value = 'Enviando Story do relatório...';
      const storyStaging = await uploadTemporaryInstagramStagingSlides(
        [reportStoryFile.value],
        'relatorio_story'
      );
      stagingPaths.push(...storyStaging.storagePaths);

      publishStepLabel.value = 'Publicando relatório nos Stories...';
      const storyRes = await callAdminInstagramApi<{
        ok: boolean;
        mediaId: string;
        permalink: string;
      }>('/api/multei/instagram/publish', {
        placement: 'stories',
        imageUrls: storyStaging.downloadUrls,
        caption: '',
        userTags: reportStoryUserTags.value
      });

      storiesSucceeded = true;

      if (target === 'stories' && storyRes.permalink) {
        lastPermalink = storyRes.permalink;
      }

      await saveMulteiInstagramPublishedPost({
        dateKey: getBrazilDateKey(),
        mode: 'general_report_story',
        itemIds: [],
        instagramMediaId: storyRes.mediaId,
        permalink: storyRes.permalink,
        caption: '',
        publishedBy: props.adminEmail
      });
    }

    if (!feedSucceeded && !storiesSucceeded) {
      throw new Error('instagram-publish-no-target');
    }

    confirmingReportPublish.value = false;
    isReportDirty.value = false;
    await showFeedback({
      type: 'success',
      title: 'Relatório publicado em @pcdvale',
      message:
        target === 'both'
          ? 'A arte institucional já está disponível no Feed e nos Stories.'
          : target === 'stories'
            ? 'O Story institucional já está disponível.'
            : 'A arte institucional já está disponível no Feed.',
      permalink: lastPermalink
    });
  } catch (err: any) {
    confirmingReportPublish.value = false;
    if (target === 'both' && feedSucceeded) {
      await showFeedback({
        type: 'error',
        title: 'Feed publicado, mas houve falha nos Stories',
        message:
          'O relatório no Feed já está no ar em @pcdvale. Use o botão abaixo para tentar publicar apenas nos Stories, sem duplicar o post no Feed.',
        permalink: feedPermalink,
        retryStoriesScope: 'report'
      });
    } else {
      await showFeedback({
        type: 'error',
        title: 'Não foi possível publicar o relatório',
        message: translateInstagramError(err, 'Verifique sua conexão e tente novamente em instantes.')
      });
    }
  } finally {
    if (stagingPaths.length > 0) {
      await deleteTemporaryInstagramStagingSlides(stagingPaths);
    }
    isPublishing.value = false;
    publishStepLabel.value = 'Publicando...';
  }
}

async function retryStoriesOnly(scope: 'city' | 'report'): Promise<void> {
  if (scope === 'city') {
    await executeCityPublish('stories');
  } else {
    await executeReportPublish('stories');
  }
}

async function switchSubMode(nextMode: SubMode): Promise<void> {
  subMode.value = nextMode;
  if (nextMode === 'general_report' && !hasLoadedReport.value) {
    await applyReportPreset('last7');
  }
}

function onSubModeTabKeydown(event: KeyboardEvent): void {
  let next: SubMode | null = null;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    next = subMode.value === 'city_daily' ? 'general_report' : 'city_daily';
  } else if (event.key === 'Home') {
    next = 'city_daily';
  } else if (event.key === 'End') {
    next = 'general_report';
  }
  if (!next) return;
  event.preventDefault();
  void switchSubMode(next);
  void nextTick(() => {
    (next === 'city_daily' ? tabCityRef.value : tabReportRef.value)?.focus();
  });
}

// Proteção contra saída acidental durante publicação ou com rascunhos modificados (F11)
const hasAnyDirtyDraft = computed<boolean>(() => {
  void dirtyCitiesVersion.value;
  if (isPublishing.value || currentCityDirty.value || isReportDirty.value) return true;
  for (const state of cityDraftStates.values()) {
    if (state.dirty) return true;
  }
  return false;
});

const handleBeforeUnload = (event: BeforeUnloadEvent) => {
  if (!isPublishing.value) return;
  event.preventDefault();
  event.returnValue = '';
};

watch(isPublishing, (busy) => {
  if (typeof window === 'undefined') return;
  if (busy) window.addEventListener('beforeunload', handleBeforeUnload);
  else window.removeEventListener('beforeunload', handleBeforeUnload);
});

const ensureDailyInitialized = () => {
  if (hasInitializedDaily.value) return;
  hasInitializedDaily.value = true;
  void loadDailyDrafts();
};

watch(
  () => props.active,
  (isActive) => {
    if (isActive) ensureDailyInitialized();
  }
);

const unregisterDirty = shared?.registerDirtyChecker?.('instagram', () => hasAnyDirtyDraft.value);

onMounted(() => {
  const savedFooterPrefs = readSavedMulteiFooterPrefs();
  cityFooterUrlInput.value = savedFooterPrefs.cityFooterUrl;
  reportFooterMessageInput.value = savedFooterPrefs.reportFooterMessage;
  reportFooterUrlInput.value = savedFooterPrefs.reportFooterUrl;

  if (props.active) {
    ensureDailyInitialized();
  }

  // F57: avisa sobre virada do dia sem descartar rascunhos em edição
  midnightRolloverTimer = setInterval(() => {
    const currentKey = getBrazilDateKey();
    if (currentKey !== todayDateKey.value) {
      hasNewDayAvailable.value = true;
    }
  }, 60_000);
});

onBeforeUnmount(() => {
  unregisterDirty?.();
  if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  }
  revokeAllSlidePreviewUrls();
  if (reportFeedPreviewUrl.value && reportFeedPreviewUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(reportFeedPreviewUrl.value);
  }
  if (reportStoryPreviewUrl.value && reportStoryPreviewUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(reportStoryPreviewUrl.value);
  }
  if (cityStoryDebounceTimer) clearTimeout(cityStoryDebounceTimer);
  if (cityFooterDebounceTimer) clearTimeout(cityFooterDebounceTimer);
  if (reportRenderDebounceTimer) clearTimeout(reportRenderDebounceTimer);
  if (midnightRolloverTimer) clearInterval(midnightRolloverTimer);
  if (multiDownloadTimer) clearTimeout(multiDownloadTimer);
  if (socialSaveTimer) clearTimeout(socialSaveTimer);
});
</script>

<style scoped>
.ig-publisher-root {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  min-width: 0;
  max-width: 100%;
}

.ig-header-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.9rem 1rem;
}

.ig-main-title {
  margin: 0 0 0.25rem;
}

.ig-main-subtitle {
  font-size: 0.88rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
  margin: 0;
  max-width: 68ch;
}

.ig-submode-switch {
  display: inline-flex;
  flex-wrap: wrap;
  max-width: 100%;
  box-sizing: border-box;
  gap: 0.35rem;
  padding: 0.3rem;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  border-radius: 12px;
}

.ig-submode-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 40px;
  padding: 0.45rem 0.95rem;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--pp-text-secondary);
  font-weight: 600;
  font-size: 0.86rem;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.ig-submode-btn.is-active {
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  border-color: var(--pp-selected-border);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}

.ig-submode-badge {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.08rem 0.48rem;
  border-radius: 9999px;
}

.ig-inline-btn-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.ig-feedback-banner {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.95rem 1.15rem;
  border-radius: 12px;
  border: 1.5px solid var(--pp-border);
}

.ig-feedback-banner.is-success {
  background: var(--pp-green-bg);
  border-color: var(--pp-green-border);
  color: var(--pp-green-text);
}

.ig-feedback-banner.is-error {
  background: var(--pp-red-bg);
  border-color: var(--pp-red-border);
  color: var(--pp-red-text);
}

.ig-feedback-title {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  font-weight: 700;
}

.ig-feedback-content p {
  margin: 0.28rem 0 0;
  font-size: 0.88rem;
  line-height: 1.45;
}

.ig-feedback-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.65rem;
}

.ig-permalink-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-weight: 600;
  font-size: 0.86rem;
  color: inherit;
  text-decoration: underline;
}

.ig-feedback-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 36px;
  background: transparent;
  border: none;
  border-radius: 8px;
  color: inherit;
  cursor: pointer;
}

.ig-window-bar,
.ig-selected-period-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.8rem 1.05rem;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 12px;
}

.ig-window-bar {
  margin-bottom: 1rem;
}

.ig-window-info,
.ig-selected-period-copy {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 0.86rem;
  color: var(--pp-text-primary);
}

.ig-live-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #16a34a;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.2);
  flex-shrink: 0;
}

.ig-skeleton-box {
  padding: 1.5rem;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.ig-empty-box {
  padding: 2.25rem 1.4rem;
  text-align: center;
  background: var(--pp-surface);
  border: 1px dashed var(--pp-border-strong);
  border-radius: 14px;
}

.ig-empty-title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  margin: 0 0 0.3rem;
}

.ig-empty-desc {
  font-size: 0.88rem;
  color: var(--pp-text-secondary);
  margin: 0 auto;
  max-width: 56ch;
  line-height: 1.45;
}

/* Stepper 3 etapas */
.ig-stepper-nav {
  width: 100%;
}

.ig-stepper {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.6rem;
}

.ig-step-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.72rem 0.9rem;
  border-radius: 12px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  color: var(--pp-text-secondary);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.ig-step-btn:hover:not(:disabled) {
  border-color: var(--pp-border-strong);
  color: var(--pp-text-primary);
}

.ig-step-btn.is-active {
  background: var(--pp-selected-bg);
  border-color: var(--pp-selected-border);
  color: var(--pp-text-primary);
}

.ig-step-btn.is-done {
  border-color: var(--pp-green-border);
  color: var(--pp-text-primary);
}

.ig-step-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ig-step-num {
  width: 26px;
  height: 26px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.78rem;
  font-weight: 700;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border-strong);
  color: var(--pp-text-primary);
  flex-shrink: 0;
}

.ig-step-btn.is-active .ig-step-num {
  background: var(--pp-accent);
  border-color: var(--pp-accent);
  color: var(--pp-accent-text);
}

.ig-step-btn.is-done .ig-step-num {
  background: var(--pp-green-bg);
  border-color: var(--pp-green-border);
  color: var(--pp-green-text);
}

.ig-step-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ig-step-label {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--pp-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ig-step-meta {
  font-size: 0.75rem;
  color: var(--pp-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ig-step-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--pp-border);
}

.ig-workspace-grid {
  display: grid;
  grid-template-columns: 290px minmax(0, 1fr);
  gap: 1.15rem;
  align-items: start;
  min-width: 0;
  max-width: 100%;
}

.ig-workspace-grid > * {
  min-width: 0;
  max-width: 100%;
}

.ig-cities-sidebar {
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 14px;
  padding: 0.95rem;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}

.ig-sidebar-heading {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  margin: 0 0 0.7rem;
}

.ig-cities-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  max-height: 680px;
  overflow-y: auto;
}

.ig-city-card {
  text-align: left;
  padding: 0.75rem 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.ig-city-card.is-selected {
  background: var(--pp-selected-bg);
  border-color: var(--pp-selected-border);
}

.ig-city-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.45rem;
  margin-bottom: 0.4rem;
}

.ig-city-name {
  font-size: 0.88rem;
  font-weight: 700;
}

.ig-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.12rem 0.5rem;
  border-radius: 9999px;
}

.ig-status-pill.is-published {
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.ig-status-pill.is-pending {
  background: var(--pp-surface);
  color: var(--pp-text-secondary);
  border: 1px solid var(--pp-border);
}

.ig-city-counts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.ig-count-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.22rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.12rem 0.45rem;
  border-radius: 6px;
}

.ig-count-chip.is-green,
.ig-cat-tag.is-green {
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
}

.ig-count-chip.is-purple,
.ig-cat-tag.is-purple {
  background: var(--pp-selected-bg);
  color: var(--pp-accent-ink);
}

.ig-count-chip.is-amber,
.ig-cat-tag.is-amber {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
}

.ig-city-saved-handle {
  margin-top: 0.35rem;
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
  font-weight: 500;
}

.ig-draft-editor,
.ig-report-container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.ig-published-today-box {
  padding: 0.85rem 1.05rem;
  border-radius: 12px;
  background: var(--pp-green-bg);
  border: 1px solid var(--pp-green-border);
  color: var(--pp-green-text);
  font-size: 0.86rem;
}

.ig-published-title {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.ig-published-links {
  margin: 0.35rem 0 0;
  padding-left: 1.25rem;
}

.ig-published-links a {
  color: inherit;
  font-weight: 600;
  text-decoration: underline;
}

.ig-panel-card {
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 14px;
  padding: 1.2rem;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}

.ig-card-header-flex {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.ig-card-title {
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  margin: 0 0 0.22rem;
}

.ig-card-helper {
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
  margin: 0;
  max-width: 64ch;
}

.ig-optional-details {
  border: 1px solid var(--pp-border);
  border-radius: 10px;
  background: var(--pp-surface-alt);
  margin-bottom: 1rem;
}

.ig-optional-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.65rem 0.9rem;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--pp-text-primary);
  cursor: pointer;
  list-style: none;
}

.ig-optional-summary::-webkit-details-marker {
  display: none;
}

.ig-optional-details[open] .ig-optional-chevron {
  transform: rotate(180deg);
}

.ig-optional-body {
  padding: 0 0.9rem 0.9rem;
}

.ig-city-footer-field {
  max-width: 440px;
}

.ig-report-footer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 0.8rem;
}

.ig-mt-sm {
  margin-top: 0.9rem;
}

.ig-inline-info {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 0.9rem;
  margin: 0 0 0.85rem;
  border-radius: 10px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-selected-border);
  color: var(--pp-text-primary);
  font-size: 0.84rem;
}

.ig-rendering-indicator {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.65rem 0.9rem;
  margin-bottom: 0.85rem;
  border-radius: 10px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  color: var(--pp-text-secondary);
  font-size: 0.84rem;
  font-weight: 500;
}

.ig-mini-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--pp-border-strong);
  border-top-color: var(--pp-accent);
  border-radius: 50%;
  animation: ig-spin 0.8s linear infinite;
  flex-shrink: 0;
}

@keyframes ig-spin {
  to {
    transform: rotate(360deg);
  }
}

.ig-slides-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
  gap: 0.95rem;
}

.ig-slide-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  border-radius: 12px;
  overflow: hidden;
  transition: opacity 0.16s ease;
}

.ig-slide-card.is-cover {
  border-color: var(--pp-selected-border);
  box-shadow: 0 0 0 1.5px var(--pp-selected-border);
}

.ig-slide-card.is-excluded {
  opacity: 0.52;
}

.ig-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.ig-format-toggle {
  display: inline-flex;
  flex-wrap: wrap;
  max-width: 100%;
  box-sizing: border-box;
  gap: 0.25rem;
  padding: 0.2rem;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  border-radius: var(--pp-btn-radius, 10px);
}

.ig-format-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 36px;
  padding: 0.36rem 0.72rem;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--pp-text-secondary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.ig-format-btn.is-active {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  border-color: var(--pp-accent);
}

.ig-slide-preview-wrap {
  position: relative;
  aspect-ratio: 4 / 5;
  background: #0f172a;
  overflow: hidden;
}

.ig-slide-preview-wrap.is-story-ratio {
  aspect-ratio: 9 / 16;
}

.ig-slide-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.ig-cover-ribbon,
.ig-order-ribbon,
.ig-excluded-ribbon {
  position: absolute;
  top: 8px;
  left: 8px;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.16rem 0.55rem;
  border-radius: 9999px;
}

.ig-cover-ribbon {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.ig-order-ribbon {
  background: rgba(15, 23, 42, 0.86);
  color: #ffffff;
}

.ig-excluded-ribbon {
  background: var(--pp-danger-solid, #b91c1c);
  color: var(--pp-danger-solid-text, #ffffff);
}

.ig-slide-meta {
  padding: 0.65rem 0.75rem 0.45rem;
  flex: 1;
}

.ig-slide-meta-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.35rem;
}

.ig-cat-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.14rem 0.48rem;
  border-radius: 6px;
}

.ig-slide-addr {
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
  margin: 0.35rem 0 0;
  line-height: 1.35;
}

.ig-slide-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  padding: 0.55rem 0.75rem 0.72rem;
  border-top: 1px solid var(--pp-border);
}

.ig-check-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--pp-text-primary);
  cursor: pointer;
}

.ig-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  min-height: 32px;
  padding: 0.22rem 0.52rem;
  font-size: 0.75rem;
  font-weight: 600;
  border-radius: 8px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  cursor: pointer;
}

.ig-mini-btn:hover {
  border-color: var(--pp-selected-border);
}

.ig-crop-trigger-btn.is-cropped {
  border-color: var(--pp-selected-border);
  color: var(--pp-accent-ink);
  background: var(--pp-selected-bg);
}

/* F57: picker inline de substituição de slide */
.ig-swap-picker {
  padding: 0.65rem 0.75rem;
  border-top: 1px solid var(--pp-selected-border);
  background: var(--pp-surface);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.ig-swap-picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--pp-text-primary);
}

.ig-swap-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  min-height: 28px;
  border: none;
  background: transparent;
  color: var(--pp-text-secondary);
  cursor: pointer;
  border-radius: 6px;
}

.ig-swap-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  max-height: 180px;
  overflow-y: auto;
}

.ig-swap-option-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0.4rem;
  border-radius: 8px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  text-align: left;
  font-size: 0.76rem;
  cursor: pointer;
}

.ig-swap-option-btn:hover {
  border-color: var(--pp-selected-border);
  background: var(--pp-selected-bg);
}

.ig-swap-thumb {
  width: 38px;
  height: 38px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
}

.ig-swap-addr {
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.ig-saved-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.76rem;
  font-weight: 600;
  padding: 0.22rem 0.65rem;
  border-radius: 9999px;
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.ig-social-saved-status {
  margin: 0.75rem 0 0;
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--pp-green-text);
}

.ig-socials-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 0.9rem;
  margin-bottom: 0.85rem;
}

.ig-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.ig-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--pp-text-primary);
}

/* F27: outline em :focus-within para não ser cortado por overflow: hidden */
.ig-input-group {
  display: flex;
  align-items: center;
  border: 1px solid var(--pp-border-input, var(--pp-border-strong));
  border-radius: var(--pp-btn-radius, 10px);
  background: var(--pp-surface);
  overflow: hidden;
}

.ig-input-group:focus-within {
  outline: 2.5px solid var(--pp-accent);
  outline-offset: 1px;
  border-color: var(--pp-accent);
}

.ig-at-prefix {
  padding: 0.55rem 0.68rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
  background: var(--pp-surface-alt);
  border-right: 1px solid var(--pp-border);
}

.ig-input {
  width: 100%;
  min-height: 40px;
  border: none;
  background: transparent;
  color: var(--pp-text-primary);
  padding: 0.52rem 0.75rem;
  font-size: 0.9rem;
  font-weight: 400;
  box-sizing: border-box;
}

.ig-input-group .ig-input:focus-visible {
  outline: none;
}

.ig-input::placeholder {
  color: var(--pp-text-placeholder);
  opacity: 1;
}

.ig-input.is-standalone {
  border: 1px solid var(--pp-border-input, var(--pp-border-strong));
  border-radius: var(--pp-btn-radius, 10px);
  background: var(--pp-surface);
}

.ig-socials-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.ig-tag-toggle {
  margin-left: auto;
}

.ig-discovery-result {
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
  margin-top: 0.9rem;
  padding: 0.8rem 1rem;
  border-radius: 10px;
  background: var(--pp-green-bg);
  border: 1px solid var(--pp-green-border);
  color: var(--pp-green-text);
  font-size: 0.85rem;
}

.ig-discovery-result.is-unverified {
  background: var(--pp-amber-bg);
  border-color: var(--pp-amber-border);
  color: var(--pp-amber-text);
}

.ig-discovery-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.ig-discovery-text p {
  margin: 0.2rem 0 0;
  line-height: 1.4;
}

.ig-discovery-bio {
  font-size: 0.8rem;
}

.ig-token-warn {
  margin-top: 0.45rem;
  display: flex;
  align-items: flex-start;
  gap: 0.38rem;
  font-weight: 600;
  color: var(--pp-red-text);
}

.ig-caption-textarea {
  width: 100%;
  border: 1px solid var(--pp-border-input, var(--pp-border-strong));
  border-radius: var(--pp-btn-radius, 10px);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  padding: 0.8rem 0.9rem;
  font-family: inherit;
  font-size: 0.9rem;
  font-weight: 400;
  line-height: 1.5;
  resize: vertical;
  box-sizing: border-box;
}

.ig-caption-textarea::placeholder {
  color: var(--pp-text-placeholder);
  opacity: 1;
}

.ig-caption-footer-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.38rem;
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

.ig-disabled-hint {
  font-size: 0.8rem;
  color: var(--pp-text-secondary);
}

.ig-publish-bar {
  margin-top: 1rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.6rem;
}

/* F54: checklist inline de confirmação */
.ig-confirm-box {
  margin-top: 1rem;
  padding: 1rem 1.15rem;
  border-radius: 12px;
  background: var(--pp-selected-bg);
  border: 1.5px solid var(--pp-selected-border);
  color: var(--pp-text-primary);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.ig-confirm-title {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
}

.ig-confirm-checklist {
  margin: 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.86rem;
  line-height: 1.45;
}

.ig-story-preview-warn {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 0.8rem;
  border-radius: 8px;
  background: var(--pp-amber-bg);
  border: 1px solid var(--pp-amber-border);
  color: var(--pp-amber-text);
  font-size: 0.82rem;
  font-weight: 600;
}

.ig-link-btn {
  border: none;
  background: transparent;
  padding: 0;
  color: inherit;
  font-size: 0.82rem;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.ig-confirm-irreversible {
  margin: 0;
  font-size: 0.8rem;
  color: var(--pp-text-secondary);
}

.ig-confirm-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.6rem;
}

/* F25 & F50: botões sem #86007d hardcoded e sem gradiente */
.ig-btn-solid,
.ig-btn-feed,
.ig-btn-story,
.ig-btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
  min-height: 40px;
  padding: 0.52rem 1rem;
  border-radius: var(--pp-btn-radius, 10px);
  font-weight: 600;
  font-size: 0.86rem;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;
}

.ig-btn-solid {
  border: 1px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.ig-btn-solid:hover:not(:disabled) {
  background: var(--pp-accent-hover);
  border-color: var(--pp-accent-hover);
}

.ig-btn-feed {
  border: 1.5px solid var(--pp-selected-border);
  background: var(--pp-selected-bg);
  color: var(--pp-accent-ink);
}

.ig-btn-feed:hover:not(:disabled) {
  border-color: var(--pp-accent);
}

.ig-btn-story,
.ig-btn-secondary {
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
}

.ig-btn-story:hover:not(:disabled),
.ig-btn-secondary:hover:not(:disabled) {
  background: var(--pp-surface-alt);
  border-color: var(--pp-selected-border);
}

.ig-btn-solid:disabled,
.ig-btn-feed:disabled,
.ig-btn-story:disabled,
.ig-btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Relatório por período */
.ig-preset-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 1rem;
}

.ig-preset-btn {
  min-height: 36px;
  padding: 0.4rem 0.88rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.ig-preset-btn.is-active {
  background: var(--pp-accent);
  border-color: var(--pp-accent);
  color: var(--pp-accent-text);
}

.ig-report-filters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 0.85rem;
}

.ig-stats-strip {
  margin: 1rem 0 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr));
  gap: 0.65rem;
}

.ig-stat-box {
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  border-radius: 12px;
  padding: 0.72rem 0.9rem;
  display: flex;
  flex-direction: column-reverse;
  gap: 0.15rem;
}

.ig-stat-box.is-green {
  border-color: var(--pp-green-border);
  background: var(--pp-green-bg);
}

.ig-stat-box dt {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.ig-stat-box.is-green dt,
.ig-stat-box.is-green dd {
  color: var(--pp-green-text);
}

.ig-stat-box dd {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.ig-report-img-holder {
  max-width: 420px;
  margin: 0 auto;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--pp-border);
  background: #0f172a;
}

.ig-report-preview-img {
  width: 100%;
  height: auto;
  display: block;
}

.ig-photo-choice-bar {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.16rem;
  border-radius: 8px;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
}

.ig-photo-choice-btn {
  min-height: 28px;
  padding: 0.2rem 0.52rem;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--pp-text-secondary);
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.ig-photo-choice-btn.is-active {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

/* Modal de Recorte (F76: z-index tokenizado) */
.ig-crop-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--pp-z-modal-ig, 9200);
  background: rgba(15, 23, 42, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.ig-crop-modal-card {
  width: 100%;
  max-width: 560px;
  max-height: 92dvh;
  overflow-y: auto;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 16px;
  padding: 1.15rem 1.25rem;
  box-shadow: 0 24px 56px rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.ig-crop-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.85rem;
}

.ig-crop-modal-title {
  margin: 0;
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
}

.ig-crop-modal-subtitle {
  margin: 0.2rem 0 0;
  font-size: 0.82rem;
  color: var(--pp-text-secondary);
  line-height: 1.4;
}

.ig-crop-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  color: var(--pp-text-primary);
  width: 38px;
  height: 38px;
  border-radius: 8px;
  cursor: pointer;
  flex-shrink: 0;
}

.ig-crop-source-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
}

.ig-crop-source-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pp-text-primary);
}

.ig-crop-stage-wrapper {
  display: flex;
  justify-content: center;
  background: #0b0f19;
  border-radius: 12px;
  padding: 0.75rem;
  border: 1px solid var(--pp-border);
}

.ig-crop-canvas-shell {
  position: relative;
  width: 100%;
  max-width: 400px;
  border-radius: 8px;
  overflow: hidden;
  border: 2px solid var(--pp-accent);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.ig-crop-canvas-shell.is-half-frame {
  max-width: 250px;
}

.ig-crop-canvas-shell.is-dragging {
  cursor: grabbing;
}

.ig-crop-canvas {
  width: 100%;
  height: auto;
  display: block;
}

.ig-crop-loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  padding: 1rem;
  text-align: center;
  background: rgba(15, 23, 42, 0.84);
  color: #ffffff;
  font-size: 0.86rem;
  font-weight: 600;
}

.ig-crop-loading-overlay p {
  margin: 0;
}

.ig-crop-drag-hint {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(15, 23, 42, 0.86);
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 500;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  pointer-events: none;
  white-space: nowrap;
}

.ig-crop-sliders-grid {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.ig-crop-slider-row {
  display: flex;
  flex-direction: column;
  gap: 0.22rem;
}

.ig-crop-slider-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.8rem;
  color: var(--pp-text-primary);
}

.ig-crop-range {
  width: 100%;
  accent-color: var(--pp-accent);
  cursor: pointer;
}

.ig-crop-modal-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding-top: 0.4rem;
  border-top: 1px solid var(--pp-border);
}

.ig-crop-footer-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

@media (max-width: 960px) {
  .ig-workspace-grid,
  .ig-stepper {
    grid-template-columns: minmax(0, 1fr);
  }

  .ig-tag-toggle {
    margin-left: 0;
  }
}

/* F58: alvos de toque mínimos de 44px em telas estreitas ou toque */
@media (max-width: 960px), (pointer: coarse) {
  .ig-crop-close-btn {
    width: 44px;
    height: 44px;
  }

  .ig-mini-btn,
  .ig-photo-choice-btn,
  .ig-feedback-close,
  .ig-swap-close {
    min-height: 44px;
    padding-inline: 0.72rem;
  }

  .ig-feedback-close,
  .ig-swap-close {
    min-width: 44px;
  }
}

@media (max-width: 520px) {
  .ig-publish-bar button,
  .ig-step-footer button {
    width: 100%;
  }
}
</style>
