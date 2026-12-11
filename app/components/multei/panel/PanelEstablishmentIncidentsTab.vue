<template>
  <section
    v-show="active"
    ref="rootRef"
    class="estab-panel-section"
    :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    aria-labelledby="estab-panel-heading"
  >
    <!-- Cabeçalho do Painel do Estabelecimento Parceiro -->
    <header class="panel-header estab-panel-header">
      <div class="estab-header-main">
        <h2 id="estab-panel-heading" class="panel-main-title">
          {{ establishment?.nome || userProfile?.estabelecimentoNome || 'Painel do estabelecimento' }}
        </h2>
        <p class="panel-main-subtitle">
          <template v-if="establishment">
            <span class="estab-sub-addr">{{ formatFullAddress(establishment) }}</span>
            <span class="estab-sub-sep" aria-hidden="true">·</span>
            <strong class="tabular-nums">Perímetro de {{ establishment.raio_metros }} m</strong>
            <span class="estab-sub-sep" aria-hidden="true">·</span>
            <span>Prazo de atuação até 23:59 do dia da ocorrência</span>
          </template>
          <template v-else>
            Acompanhe ocorrências registradas dentro do seu perímetro em tempo real e registre a atuação no mesmo dia.
          </template>
        </p>
      </div>

      <div class="users-header-actions estab-header-actions">
        <button
          v-if="isDevMockMode && activeEstablishmentId"
          type="button"
          class="btn-simulate-live"
          :disabled="isSimulating"
          @click="handleSimulateLiveIncident"
        >
          <PanelIcon name="bell" :size="15" />
          <span>{{ isSimulating ? 'Simulando...' : 'Simular ocorrência agora' }}</span>
        </button>

        <button
          v-if="establishment"
          type="button"
          class="btn-floors-toggle"
          :class="{ 'is-open': isFloorsEditorOpen }"
          :aria-expanded="isFloorsEditorOpen ? 'true' : 'false'"
          aria-controls="estab-floors-panel"
          @click="toggleFloorsEditor"
        >
          <PanelIcon name="sliders" :size="15" />
          <span>Pisos ({{ establishment.pisos?.length || 0 }})</span>
        </button>

        <button
          type="button"
          class="btn-sound-toggle"
          :class="{ 'is-on': soundAlertEnabled }"
          :aria-pressed="soundAlertEnabled ? 'true' : 'false'"
          @click="toggleSoundAlert"
        >
          <PanelIcon :name="soundAlertEnabled ? 'volume-2' : 'volume-x'" :size="15" />
          <span>{{ soundAlertEnabled ? 'Som de alerta ativo' : 'Som de alerta' }}</span>
        </button>

        <button
          type="button"
          class="btn-refresh-list"
          :disabled="isLoading"
          @click="loadData"
        >
          <PanelIcon name="refresh" :size="15" />
          <span>{{ isLoading ? 'Atualizando...' : 'Atualizar' }}</span>
        </button>
      </div>
    </header>

    <div v-if="loadError" class="panel-load-error-banner" role="alert">
      <div class="panel-load-error-copy">
        <PanelIcon name="alert-triangle" :size="20" />
        <div>
          <strong>Erro ao carregar ocorrências do estabelecimento</strong>
          <p>{{ loadError }}</p>
        </div>
      </div>
      <button type="button" class="btn-retry-load" :disabled="isLoading" @click="loadData">
        <PanelIcon name="refresh" :size="15" />
        <span>Tentar novamente</span>
      </button>
    </div>

    <div v-if="!activeEstablishmentId && !isLoading" class="panel-load-error-banner" role="alert">
      <div class="panel-load-error-copy">
        <PanelIcon name="store" :size="20" />
        <div>
          <strong>Nenhum estabelecimento vinculado a esta conta</strong>
          <p>Peça à administração da Vale PcD para vincular seu cadastro a um estabelecimento parceiro.</p>
        </div>
      </div>
    </div>

    <!-- Painel inline de cadastro de pisos/setores pela parceria -->
    <section
      v-if="isFloorsEditorOpen && establishment"
      id="estab-floors-panel"
      class="estab-floors-panel"
      aria-labelledby="estab-floors-heading"
    >
      <div class="estab-floors-header">
        <div>
          <h3 id="estab-floors-heading" class="estab-floors-title">Pisos e setores do estabelecimento</h3>
          <p class="estab-floors-desc">
            Os pisos cadastrados aparecem como seleção para quem registrar uma ocorrência após confirmar que está em <strong>{{ establishment.nome }}</strong>.
          </p>
        </div>
        <button
          type="button"
          class="btn-user-quick"
          @click="isFloorsEditorOpen = false"
        >
          <PanelIcon name="close" :size="14" />
          <span>Fechar</span>
        </button>
      </div>

      <div class="estab-floors-add-row">
        <div class="form-field estab-floors-input-field">
          <label for="partner-new-floor-input" class="field-label">Adicionar piso ou setor</label>
          <input
            id="partner-new-floor-input"
            v-model="newFloorInput"
            type="text"
            :maxlength="MAX_ESTABLISHMENT_FLOOR_LABEL_LEN"
            placeholder="Ex.: Estacionamento G4, Subsolo Azul, Piso L2"
            class="field-input"
            :disabled="isSavingFloors"
            @keydown.enter.prevent="addDraftFloor(newFloorInput)"
          />
        </div>
        <button
          type="button"
          class="btn-user-quick estab-btn-add-floor"
          :disabled="isSavingFloors || !newFloorInput.trim()"
          @click="addDraftFloor(newFloorInput)"
        >
          <PanelIcon name="plus" :size="15" />
          <span>Adicionar</span>
        </button>
      </div>

      <div v-if="unusedFloorSuggestions.length > 0" class="estab-floor-suggestions" role="group" aria-label="Sugestões rápidas de pisos">
        <span class="estab-floor-sug-label">Sugestões rápidas:</span>
        <button
          v-for="sug in unusedFloorSuggestions"
          :key="sug"
          type="button"
          class="estab-floor-sug-chip"
          :disabled="isSavingFloors"
          @click="addDraftFloor(sug)"
        >
          <PanelIcon name="plus" :size="12" />
          <span>{{ sug }}</span>
        </button>
      </div>

      <div v-if="draftFloors.length === 0" class="estab-floors-empty">
        Nenhum piso cadastrado ainda. Adicione pisos acima para facilitar a localização das ocorrências pela sua equipe.
      </div>

      <ul v-else class="estab-floors-chip-list" aria-label="Pisos cadastrados">
        <li v-for="(floor, idx) in draftFloors" :key="floor" class="estab-floor-chip">
          <PanelIcon name="building" :size="13" />
          <span>{{ floor }}</span>
          <button
            type="button"
            class="estab-floor-chip-remove"
            :aria-label="`Remover piso ${floor}`"
            :disabled="isSavingFloors"
            @click="removeDraftFloor(idx)"
          >
            <PanelIcon name="close" :size="12" />
          </button>
        </li>
      </ul>

      <p v-if="floorsError" class="field-inline-error" role="alert">{{ floorsError }}</p>
      <div v-if="floorsSuccess" class="user-success-alert" role="status">
        <p class="user-feedback-text">
          <PanelIcon name="check-circle" :size="16" />
          <span>{{ floorsSuccess }}</span>
        </p>
      </div>

      <div class="estab-floors-footer">
        <button
          type="button"
          class="btn-save-user"
          :disabled="isSavingFloors || !isFloorsDirty"
          @click="savePartnerFloors"
        >
          <PanelIcon name="save" :size="15" />
          <span>{{ isSavingFloors ? 'Salvando pisos...' : 'Salvar pisos' }}</span>
        </button>
      </div>
    </section>

    <!-- 4 Indicadores operacionais (plano, nível único, tabular-nums) -->
    <section
      v-if="activeEstablishmentId"
      class="estab-kpi-strip"
      aria-label="Resumo operacional do estabelecimento"
    >
      <div class="estab-kpi-item" :class="{ 'is-pending-alert': kpis.pendingToday > 0 }">
        <span class="estab-kpi-label">Pendentes hoje</span>
        <strong class="estab-kpi-value tabular-nums">{{ kpis.pendingToday }}</strong>
        <span class="estab-kpi-note">prazo até 23:59</span>
      </div>

      <div class="estab-kpi-item is-acted">
        <span class="estab-kpi-label">Atuadas no dia</span>
        <strong class="estab-kpi-value tabular-nums">
          {{ kpis.acted }}
          <span v-if="kpis.slaRatePct !== null" class="estab-kpi-pct">({{ kpis.slaRatePct }}%)</span>
        </strong>
        <span class="estab-kpi-note">com nota pública registrada</span>
      </div>

      <div class="estab-kpi-item is-expired">
        <span class="estab-kpi-label">Não resolvidas</span>
        <strong class="estab-kpi-value tabular-nums">{{ kpis.expired }}</strong>
        <span class="estab-kpi-note">passou do dia sem atuação</span>
      </div>

      <div class="estab-kpi-item">
        <span class="estab-kpi-label">Tempo médio</span>
        <strong class="estab-kpi-value tabular-nums">{{ kpis.avgResponseLabel }}</strong>
        <span class="estab-kpi-note">do registro à atuação</span>
      </div>
    </section>

    <!-- Barra de filtros rápidos por estado + busca -->
    <div v-if="activeEstablishmentId" class="estab-filter-toolbar">
      <div class="estab-status-pills" role="tablist" aria-label="Filtrar fila por situação">
        <button
          v-for="tab in statusFilterTabs"
          :key="tab.id"
          type="button"
          role="tab"
          class="estab-filter-pill"
          :class="{ 'is-active': activeFilter === tab.id, [`is-tone-${tab.tone}`]: true }"
          :aria-selected="activeFilter === tab.id ? 'true' : 'false'"
          @click="activeFilter = tab.id"
        >
          <span>{{ tab.label }}</span>
          <span class="estab-pill-count tabular-nums">{{ tab.count }}</span>
        </button>
      </div>

      <div class="estab-search-wrap">
        <label for="estab-incident-search" class="sr-only">Buscar ocorrências do estabelecimento</label>
        <input
          id="estab-incident-search"
          ref="searchInputRef"
          v-model="searchQuery"
          type="search"
          placeholder="Buscar por código, descrição ou rua"
          class="field-input filter-input-with-clear"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="btn-inline-clear"
          aria-label="Limpar busca"
          @click="searchQuery = ''"
        >
          <PanelIcon name="close" :size="15" />
        </button>
      </div>
    </div>

    <!-- Skeleton no carregamento inicial -->
    <div
      v-if="isLoading && incidents.length === 0"
      class="panel-skeleton-layout"
      role="status"
      aria-label="Carregando ocorrências do estabelecimento"
    >
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-tabs"></div>
        <div class="panel-skeleton-line is-item"></div>
        <div class="panel-skeleton-line is-item"></div>
      </div>
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-title"></div>
        <div class="panel-skeleton-line is-media"></div>
        <div class="panel-skeleton-line"></div>
      </div>
    </div>

    <!-- Layout Master-Detail -->
    <div
      v-else-if="activeEstablishmentId"
      class="master-detail-grid estab-master-detail"
      :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    >
      <!-- COLUNA ESQUERDA: Fila de ocorrências -->
      <aside class="master-column estab-queue-column" aria-label="Fila de ocorrências do estabelecimento">
        <div v-if="filteredIncidents.length === 0" class="list-empty-state">
          <span class="empty-icon" aria-hidden="true">
            <PanelIcon :name="activeFilter === 'pending' ? 'check-circle' : 'inbox'" :size="22" />
          </span>
          <p class="empty-title">{{ emptyStateTitle }}</p>
          <p class="empty-desc">{{ emptyStateDesc }}</p>
        </div>

        <ul v-else class="report-list estab-queue-list">
          <li v-for="inc in filteredIncidents" :key="inc.id" class="report-list-item">
            <article
              class="estab-queue-card"
              :class="{ 'is-selected': selectedIncidentId === inc.id }"
            >
              <div class="estab-queue-card-top">
                <span class="natureza-pill" :class="getPanelCategoryMeta(inc.natureza).pillClass">
                  <PanelIcon :name="getPanelCategoryMeta(inc.natureza).icon" :size="12" />
                  <span>{{ getPanelCategoryMeta(inc.natureza).shortLabel }}</span>
                </span>

                <span class="estab-state-chip" :class="`is-${getItemBucket(inc)}`">
                  <PanelIcon :name="getBucketMeta(getItemBucket(inc)).icon" :size="12" />
                  <span>{{ getBucketMeta(getItemBucket(inc)).label }}</span>
                </span>
              </div>

              <button
                type="button"
                class="user-card-primary-btn estab-queue-card-btn"
                :aria-current="selectedIncidentId === inc.id ? 'true' : undefined"
                @click="selectIncident(inc, { openDetail: true })"
              >
                {{ inc.rua || formatPanelIncidentLocation(inc) }}
              </button>

              <p v-if="inc.estabelecimento_piso" class="estab-queue-floor-pill">
                <PanelIcon name="building" :size="12" />
                <span>{{ inc.estabelecimento_piso }}</span>
              </p>

              <p v-if="inc.descricao" class="estab-queue-excerpt">
                {{ inc.descricao }}
              </p>

              <div class="estab-queue-meta-row">
                <span class="estab-queue-time tabular-nums">
                  <PanelIcon name="clock" :size="12" />
                  <span>{{ formatElapsedSince(inc.timestamp, nowDate) }}</span>
                </span>
                <span
                  v-if="typeof inc.estabelecimento_match_distancia_m === 'number'"
                  class="estab-queue-dist tabular-nums"
                >
                  a {{ inc.estabelecimento_match_distancia_m }} m
                </span>
              </div>
            </article>
          </li>
        </ul>
      </aside>

      <!-- COLUNA DIREITA: Detalhe + Ação Inline -->
      <section class="detail-column" aria-label="Detalhes e registro de atuação">
        <button type="button" class="btn-mobile-back-list" @click="mobileDetailOpen = false">
          <PanelIcon name="arrow-left" :size="16" />
          <span>Voltar à fila</span>
        </button>

        <div v-if="!selectedIncident" class="detail-card estab-detail-empty">
          <PanelIcon name="store" :size="26" />
          <p class="empty-title">Selecione uma ocorrência na fila</p>
          <p class="empty-desc">
            Clique em qualquer registro à esquerda para ver a foto, confirmar se ocorreu no perímetro e registrar a atuação do dia.
          </p>
        </div>

        <div v-else class="detail-card estab-detail-card">
          <!-- Cabeçalho do detalhe -->
          <div class="estab-detail-header">
            <div class="estab-detail-badges">
              <span class="natureza-pill" :class="getPanelCategoryMeta(selectedIncident.natureza).pillClass">
                <PanelIcon :name="getPanelCategoryMeta(selectedIncident.natureza).icon" :size="13" />
                <span>{{ getPanelCategoryMeta(selectedIncident.natureza).label }}</span>
              </span>

              <span class="estab-state-chip" :class="`is-${selectedBucket}`">
                <PanelIcon :name="getBucketMeta(selectedBucket).icon" :size="13" />
                <span>{{ getBucketMeta(selectedBucket).publicLabel }}</span>
              </span>
            </div>

            <div class="estab-detail-header-actions">
              <CopyCodeButton v-if="selectedIncident.id" :code="selectedIncident.id" />
              <button
                type="button"
                class="btn-user-quick"
                @click="openMulteiLocationModalFor(selectedIncident)"
              >
                <PanelIcon name="map" :size="14" />
                <span>Ver no mapa</span>
              </button>
            </div>
          </div>

          <!-- Faixa de prazo quando ainda pendente no dia -->
          <div
            v-if="selectedBucket === 'pending'"
            class="estab-deadline-bar"
            :class="{ 'is-urgent': selectedDeadlineInfo.isUrgent }"
            role="status"
          >
            <PanelIcon name="clock" :size="16" />
            <span>
              <strong>{{ selectedDeadlineInfo.label }}</strong> — após 23:59 sem registro, a ocorrência entra como não resolvida.
            </span>
          </div>

          <!-- Foto(s) da ocorrência -->
          <div class="estab-detail-media-row">
            <div v-if="selectedIncident.em_revisao_denuncia" class="estab-photo-hidden">
              <PanelIcon name="flag" :size="18" />
              <span>Foto oculta temporariamente enquanto a moderação analisa um reporte da comunidade.</span>
            </div>
            <div v-else-if="selectedPhotos.length > 0" class="estab-photo-grid">
              <button
                v-for="(photo, idx) in selectedPhotos"
                :key="photo.url"
                type="button"
                class="estab-photo-thumb-btn"
                :aria-label="`Ampliar foto ${idx + 1} da ocorrência`"
                @click="openPanelLightbox(selectedPhotos, idx)"
              >
                <img :src="photo.url" :alt="photo.alt" class="estab-photo-thumb" />
                <span class="estab-photo-zoom-pill">
                  <PanelIcon name="zoom-in" :size="13" />
                  <span>Ampliar</span>
                </span>
              </button>
            </div>
          </div>

          <!-- Metadados da ocorrência -->
          <dl class="estab-meta-list">
            <div v-if="selectedIncident.estabelecimento_piso" class="estab-meta-row">
              <dt>Piso / setor informado</dt>
              <dd class="estab-meta-floor-highlight">{{ selectedIncident.estabelecimento_piso }}</dd>
            </div>
            <div class="estab-meta-row">
              <dt>Endereço registrado</dt>
              <dd>{{ formatPanelIncidentLocation(selectedIncident) }}</dd>
            </div>
            <div class="estab-meta-row">
              <dt>Data e horário</dt>
              <dd class="tabular-nums">
                {{ formatPanelDateTime(String(selectedIncident.timestamp)) }}
                ({{ formatElapsedSince(selectedIncident.timestamp, nowDate) }})
              </dd>
            </div>
            <div v-if="typeof selectedIncident.estabelecimento_match_distancia_m === 'number'" class="estab-meta-row">
              <dt>Distância do ponto cadastrado</dt>
              <dd class="tabular-nums">
                {{ selectedIncident.estabelecimento_match_distancia_m }} m
                <template v-if="establishment"> (perímetro configurado: {{ establishment.raio_metros }} m)</template>
              </dd>
            </div>
            <div v-if="selectedIncident.descricao" class="estab-meta-row">
              <dt>Relato enviado</dt>
              <dd>{{ selectedIncident.descricao }}</dd>
            </div>
          </dl>

          <div class="estab-section-divider"></div>

          <!-- =================================================================
               ESTADO 1: PENDENTE HOJE (prazo ativo até 23:59 — atuação liberada)
               ================================================================= -->
          <div v-if="selectedBucket === 'pending'" class="estab-action-zone">
            <h3 class="estab-action-title">Registrar atuação da administração</h3>
            <p class="estab-action-hint">
              Ao confirmar, o selo público da ocorrência muda para <strong>“Administração atuou”</strong> e a nota abaixo fica visível no mapa.
            </p>

            <!-- Etapa 1: Preenchimento da atuação -->
            <template v-if="actionStep === 'edit'">
              <div class="estab-presets-row" role="group" aria-label="Sugestões rápidas de texto">
                <button
                  v-for="preset in ESTABLISHMENT_ACTION_PRESETS"
                  :key="preset.id"
                  type="button"
                  class="estab-preset-chip"
                  :disabled="isSubmittingAction"
                  @click="applyActionPreset(preset.text)"
                >
                  <PanelIcon name="sparkles" :size="13" />
                  <span>{{ preset.label }}</span>
                </button>
              </div>

              <div class="form-field">
                <label for="estab-action-note" class="field-label">
                  Nota pública obrigatória sobre a atuação *
                </label>
                <p id="estab-action-note-lgpd" class="estab-lgpd-hint">
                  <PanelIcon name="shield-alert" :size="14" />
                  <span>LGPD: não informe placa do veículo, nome de motorista ou qualquer dado pessoal.</span>
                </p>
                <textarea
                  id="estab-action-note"
                  ref="noteInputRef"
                  v-model="actionNote"
                  rows="4"
                  :maxlength="MAX_ESTABLISHMENT_NOTE_LEN"
                  placeholder="Ex.: Equipe de segurança deslocada ao piso G1, motorista orientado e vaga PcD liberada."
                  class="field-input estab-textarea"
                  :aria-invalid="noteError ? 'true' : undefined"
                  aria-describedby="estab-action-note-lgpd estab-action-note-counter"
                  :disabled="isSubmittingAction"
                  @input="noteError = ''"
                ></textarea>
                <p
                  id="estab-action-note-counter"
                  class="estab-char-counter tabular-nums"
                  :class="{ 'is-short': noteSubmitted && trimmedNoteLen < MIN_ESTABLISHMENT_NOTE_LEN }"
                >
                  {{ trimmedNoteLen }} de {{ MAX_ESTABLISHMENT_NOTE_LEN }} caracteres
                  <template v-if="trimmedNoteLen < MIN_ESTABLISHMENT_NOTE_LEN">
                    (mínimo {{ MIN_ESTABLISHMENT_NOTE_LEN }})
                  </template>
                </p>
                <p v-if="noteError" class="field-inline-error" role="alert">
                  {{ noteError }}
                </p>
              </div>

              <!-- Foto opcional da verificação (sempre com filtro automático de privacidade LGPD) -->
              <div class="estab-optional-photo-block">
                <div class="estab-optional-photo-top">
                  <span class="field-label">Foto opcional da verificação</span>
                  <span class="estab-optional-tag">
                    <PanelIcon name="shield-check" :size="13" />
                    <span>Filtro de privacidade aplicado automaticamente</span>
                  </span>
                </div>

                <div
                  v-if="isProcessingOptPhoto"
                  class="estab-opt-photo-processing"
                  role="status"
                  aria-live="polite"
                >
                  <span class="estab-spinner-dot" aria-hidden="true"></span>
                  <span>Aplicando filtro de privacidade (ocultando rostos e placas)...</span>
                </div>

                <div v-else-if="optionalPhotoDataUrl" class="estab-opt-photo-preview">
                  <button
                    type="button"
                    class="estab-opt-photo-thumb-btn"
                    aria-label="Ampliar foto verificada com filtro de privacidade"
                    @click="openPanelLightbox(optionalPhotoDataUrl, 'Foto da verificação com filtro de privacidade aplicado')"
                  >
                    <img
                      :src="optionalPhotoDataUrl"
                      alt="Prévia da foto da verificação com filtro de privacidade aplicado"
                      class="estab-opt-photo-img"
                    />
                  </button>
                  <div class="estab-opt-photo-meta">
                    <span class="estab-privacy-applied-badge">
                      <PanelIcon name="shield-check" :size="13" />
                      <span>{{ optPhotoMaskSummary }}</span>
                    </span>
                    <div class="estab-opt-photo-actions">
                      <button
                        type="button"
                        class="btn-user-quick"
                        :disabled="isSubmittingAction"
                        @click="optPhotoInputRef?.click()"
                      >
                        <PanelIcon name="image" :size="13" />
                        <span>Trocar foto</span>
                      </button>
                      <button
                        type="button"
                        class="btn-user-quick btn-user-quick-danger"
                        :disabled="isSubmittingAction"
                        @click="clearOptionalPhoto"
                      >
                        <PanelIcon name="trash" :size="13" />
                        <span>Remover</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div v-else class="estab-opt-photo-triggers">
                  <button
                    type="button"
                    class="btn-user-quick"
                    :disabled="isSubmittingAction || isProcessingOptPhoto"
                    @click="showOptPhotoCamera = true"
                  >
                    <PanelIcon name="camera" :size="14" />
                    <span>Tirar foto</span>
                  </button>
                  <button
                    type="button"
                    class="btn-user-quick"
                    :disabled="isSubmittingAction || isProcessingOptPhoto"
                    @click="optPhotoInputRef?.click()"
                  >
                    <PanelIcon name="image" :size="14" />
                    <span>Anexar foto do local verificado</span>
                  </button>
                </div>

                <input
                  ref="optPhotoInputRef"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  class="sr-only"
                  tabindex="-1"
                  aria-hidden="true"
                  @change="handleOptionalPhotoChange"
                />

                <div v-if="optPhotoError" class="estab-opt-photo-error-box" role="alert">
                  <p class="field-inline-error">{{ optPhotoError }}</p>
                  <div v-if="canRetryOptPhotoPrivacy && pendingRawOptPhoto" class="estab-opt-photo-retry-row">
                    <button
                      type="button"
                      class="btn-user-quick"
                      :disabled="isProcessingOptPhoto || isSubmittingAction"
                      @click="retryOptionalPhotoPrivacyCheck"
                    >
                      <PanelIcon name="refresh" :size="13" />
                      <span>Tentar filtro novamente</span>
                    </button>
                    <button
                      type="button"
                      class="btn-user-quick"
                      :disabled="isProcessingOptPhoto || isSubmittingAction"
                      @click="clearOptionalPhoto"
                    >
                      <span>Descartar foto</span>
                    </button>
                  </div>
                </div>
              </div>

              <p v-if="actionError" class="login-error-alert" role="alert">{{ actionError }}</p>

              <div class="estab-primary-action-row">
                <button
                  type="button"
                  class="btn-save-user"
                  :disabled="isSubmittingAction || isProcessingOptPhoto"
                  @click="goToActionConfirm"
                >
                  <PanelIcon name="shield-check" :size="16" />
                  <span>{{ isProcessingOptPhoto ? 'Aplicando filtro de privacidade...' : 'Revisar e publicar atuação' }}</span>
                </button>
              </div>
            </template>

            <!-- Etapa 2: Confirmação inline mostrando prévia exata do selo público -->
            <div
              v-else
              ref="confirmBoxRef"
              class="estab-confirm-preview"
              role="group"
              aria-labelledby="estab-confirm-heading"
              @keydown.esc.prevent="actionStep = 'edit'"
            >
              <h4 id="estab-confirm-heading" class="estab-confirm-heading">
                Confirmar publicação no mapa público
              </h4>
              <p class="estab-confirm-sub">
                Assim que confirmar, qualquer pessoa no mapa verá o selo genérico abaixo (sem expor o nome comercial) junto com sua nota:
              </p>

              <div class="estab-public-preview-strip">
                <span class="estab-state-chip is-acted">
                  <PanelIcon name="shield-check" :size="13" />
                  <span>Administração atuou</span>
                </span>
                <p class="estab-preview-note-text">{{ actionNote.trim() }}</p>
                <div v-if="optionalPhotoDataUrl" class="estab-confirm-photo-row">
                  <button
                    type="button"
                    class="estab-opt-photo-thumb-btn"
                    aria-label="Ampliar foto da atuação com filtro de privacidade"
                    @click="openPanelLightbox(optionalPhotoDataUrl, 'Foto da atuação com filtro de privacidade aplicado')"
                  >
                    <img
                      :src="optionalPhotoDataUrl"
                      alt="Foto da atuação com filtro de privacidade aplicado"
                      class="estab-opt-photo-img"
                    />
                  </button>
                  <span class="estab-privacy-applied-badge">
                    <PanelIcon name="shield-check" :size="13" />
                    <span>{{ optPhotoMaskSummary }}</span>
                  </span>
                </div>
              </div>

              <p v-if="actionError" class="login-error-alert" role="alert">{{ actionError }}</p>

              <div class="delete-confirm-actions">
                <button
                  type="button"
                  class="btn-cancel-delete"
                  :disabled="isSubmittingAction"
                  @click="actionStep = 'edit'"
                >
                  Voltar e editar
                </button>
                <button
                  type="button"
                  class="btn-confirm-acted"
                  :disabled="isSubmittingAction"
                  @click="submitAction"
                >
                  <PanelIcon name="check-circle" :size="15" />
                  <span>{{ isSubmittingAction ? 'Publicando...' : 'Confirmar e marcar como verificada' }}</span>
                </button>
              </div>
            </div>

            <!-- Ação secundária discreta: Fora do nosso perímetro -->
            <div class="estab-out-of-scope-section">
              <button
                v-if="!isOutOfScopeOpen"
                type="button"
                class="btn-out-of-scope-trigger"
                :disabled="isSubmittingAction"
                @click="isOutOfScopeOpen = true"
              >
                <PanelIcon name="ban" :size="14" />
                <span>Esta ocorrência não aconteceu na nossa área</span>
              </button>

              <div
                v-else
                class="estab-out-of-scope-box"
                role="group"
                aria-labelledby="estab-out-title"
                @keydown.esc.prevent="isOutOfScopeOpen = false"
              >
                <h4 id="estab-out-title" class="estab-out-title">Marcar como fora do nosso perímetro</h4>
                <p class="estab-out-desc">
                  O selo <strong>“Administração notificada”</strong> será removido do mapa público e este registro não entrará nas estatísticas do estabelecimento.
                </p>

                <fieldset class="estab-reason-fieldset">
                  <legend class="sr-only">Motivo para fora do perímetro</legend>
                  <label
                    v-for="r in ESTABLISHMENT_OUT_OF_SCOPE_REASONS"
                    :key="r.value"
                    class="estab-reason-option"
                    :class="{ 'is-checked': outOfScopeReason === r.value }"
                  >
                    <input
                      v-model="outOfScopeReason"
                      type="radio"
                      name="estab-out-reason"
                      :value="r.value"
                      :disabled="isSubmittingAction"
                    />
                    <span class="estab-reason-texts">
                      <strong>{{ r.label }}</strong>
                      <span>{{ r.helper }}</span>
                    </span>
                  </label>
                </fieldset>

                <div class="delete-confirm-actions">
                  <button
                    type="button"
                    class="btn-cancel-delete"
                    :disabled="isSubmittingAction"
                    @click="isOutOfScopeOpen = false"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    class="btn-confirm-warn"
                    :disabled="isSubmittingAction"
                    @click="submitOutOfScope"
                  >
                    {{ isSubmittingAction ? 'Salvando...' : 'Confirmar fora do perímetro' }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- =================================================================
               ESTADO 2: ATUADA NO DIA (confirmada e publicada)
               ================================================================= -->
          <div v-else-if="selectedBucket === 'acted'" class="estab-readonly-block is-acted">
            <div class="estab-readonly-top">
              <span class="estab-state-chip is-acted">
                <PanelIcon name="shield-check" :size="14" />
                <span>Administração atuou</span>
              </span>
              <span class="estab-readonly-time tabular-nums">
                {{ formatPanelDateTime(selectedIncident.estabelecimento_atuou_em) }}
                <template v-if="selectedResponseDuration">
                  · respondida em {{ selectedResponseDuration }}
                </template>
              </span>
            </div>

            <p class="estab-published-note">
              {{ selectedIncident.estabelecimento_nota }}
            </p>

            <div v-if="selectedIncident.estabelecimento_foto_url" class="estab-acted-photo-wrap">
              <button
                type="button"
                class="estab-photo-thumb-btn is-compact"
                aria-label="Ampliar foto enviada na atuação"
                @click="
                  openPanelLightbox(
                    selectedIncident.estabelecimento_foto_url,
                    'Foto registrada pela administração do local'
                  )
                "
              >
                <img
                  :src="selectedIncident.estabelecimento_foto_url"
                  alt="Foto registrada pela administração do local"
                  class="estab-photo-thumb"
                />
                <span class="estab-photo-zoom-pill">
                  <PanelIcon name="zoom-in" :size="13" />
                  <span>Foto da atuação</span>
                </span>
              </button>
            </div>
          </div>

          <!-- =================================================================
               ESTADO 3: PRAZO DO DIA ENCERRADO (somente leitura — trânsito e mobilidade)
               ================================================================= -->
          <div v-else-if="selectedBucket === 'expired'" class="estab-readonly-block is-expired" role="status">
            <div class="estab-readonly-top">
              <span class="estab-state-chip is-expired">
                <PanelIcon name="lock" :size="14" />
                <span>Sem atuação no dia · Prazo encerrado</span>
              </span>
            </div>
            <p class="estab-readonly-copy">
              O prazo de atuação para esta ocorrência encerrou às <strong>23:59</strong> do dia do registro. Ela foi contabilizada na estatística de <strong>não resolvidas</strong> e exibida no mapa público com o selo <strong>“Sem atuação no dia”</strong>. Registros de dias anteriores permanecem somente leitura.
            </p>
          </div>

          <!-- =================================================================
               ESTADO 4: FORA DO PERÍMETRO
               ================================================================= -->
          <div v-else class="estab-readonly-block is-out">
            <div class="estab-readonly-top">
              <span class="estab-state-chip is-out">
                <PanelIcon name="ban" :size="14" />
                <span>Marcada como fora do perímetro</span>
              </span>
              <span v-if="selectedIncident.estabelecimento_fora_em" class="estab-readonly-time tabular-nums">
                {{ formatPanelDateTime(selectedIncident.estabelecimento_fora_em) }}
              </span>
            </div>
            <p class="estab-readonly-copy">
              <strong>Motivo:</strong> {{ getOutOfScopeReasonLabel(selectedIncident.estabelecimento_fora_motivo) }}. O selo público de notificação foi removido e esta ocorrência não entra nas estatísticas do estabelecimento.
            </p>
          </div>

          <div v-if="actionSuccessMsg" class="user-success-alert" role="status">
            <p class="user-feedback-text">
              <PanelIcon name="check-circle" :size="16" />
              <span>{{ actionSuccessMsg }}</span>
            </p>
          </div>
        </div>
      </section>
    </div>
    <MulteiCameraCapture
      v-if="showOptPhotoCamera"
      @photo-taken="handleOptionalCameraPhoto"
      @cancel="showOptPhotoCamera = false"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import type { ReportedIncident } from '~/types';
import {
  fetchEstablishmentByIdFromFirebase,
  fetchEstablishmentIncidentsFromFirebase,
  recordEstablishmentActionInFirebase,
  markIncidentOutOfEstablishmentPerimeterInFirebase,
  updateEstablishmentFloorsInFirebase,
  mockSimulateIncomingEstablishmentIncident,
  isFirebaseMockEnabled,
  type PartnerEstablishment
} from '~/services/firebaseService';
import {
  ESTABLISHMENT_ACTION_PRESETS,
  ESTABLISHMENT_OUT_OF_SCOPE_REASONS,
  ESTABLISHMENT_FLOOR_SUGGESTIONS,
  MIN_ESTABLISHMENT_NOTE_LEN,
  MAX_ESTABLISHMENT_NOTE_LEN,
  MAX_ESTABLISHMENT_FLOOR_LABEL_LEN,
  sanitizeEstablishmentFloors,
  sanitizeEstablishmentFloorLabel,
  resolveEstablishmentPublicState,
  getSameDayDeadlineInfo,
  formatElapsedSince,
  formatResponseDuration,
  getOutOfScopeReasonLabel,
  type EstablishmentOutOfScopeReason
} from '~/utils/multeiEstablishments';
import {
  useMulteiPanelShared,
  normalizePanelSearch,
  getPanelCategoryMeta,
  formatPanelIncidentLocation,
  formatPanelDateTime,
  type PanelLightboxPhoto
} from '~/composables/useMulteiPanelShared';
import { initializeGeminiClient, analyzeIncidentImage } from '~/services/geminiRemote';
import {
  prepareImageForGemini,
  blurSensitiveContentAndCompress,
  resizeImageForServer
} from '~/services/imageProcessor';
import PanelIcon, { type PanelIconName } from './PanelIcon.vue';
import CopyCodeButton from './CopyCodeButton.vue';

type QueueBucket = 'pending' | 'acted' | 'expired' | 'out';

const props = defineProps<{
  active: boolean;
}>();

const emit = defineEmits<{
  (e: 'pending-count', count: number): void;
  (e: 'data-changed'): void;
}>();

const OPT_PHOTO_PRIVACY_BLOCK_MSG =
  'Não foi possível aplicar o filtro de privacidade (rostos e placas). Para proteger a privacidade (LGPD), o anexo fica bloqueado até que a verificação automática seja concluída.';
const geminiClient = initializeGeminiClient();

const { userProfile, announceSr, openPanelLightbox, openMulteiLocationModalFor, registerDirtyChecker } =
  useMulteiPanelShared();

const isDevMockMode = computed(() => isFirebaseMockEnabled());
const activeEstablishmentId = computed(() => String(userProfile.value?.estabelecimentoId || '').trim());

const MOBILE_QUERY = '(max-width: 960px)';
const rootRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const noteInputRef = ref<HTMLTextAreaElement | null>(null);
const optPhotoInputRef = ref<HTMLInputElement | null>(null);
const confirmBoxRef = ref<HTMLElement | null>(null);

const isMobile = ref(false);
const mobileDetailOpen = ref(false);
let mobileMql: MediaQueryList | null = null;

const establishment = ref<PartnerEstablishment | null>(null);
const incidents = ref<ReportedIncident[]>([]);
const hasLoadedOnce = ref(false);
const isLoading = ref(false);
const loadError = ref('');
const isSimulating = ref(false);

const activeFilter = ref<QueueBucket>('pending');
const searchQuery = ref('');
const selectedIncidentId = ref<string | null>(null);

// Relógio reativo a cada 60s para manter tempo decorrido e virada das 23:59 atualizados em tela aberta
const nowTick = ref(Date.now());
const nowDate = computed(() => new Date(nowTick.value));
let clockTimer: ReturnType<typeof setInterval> | null = null;

// Gestão de pisos/setores pela parceria
const isFloorsEditorOpen = ref(false);
const draftFloors = ref<string[]>([]);
const newFloorInput = ref('');
const isSavingFloors = ref(false);
const floorsError = ref('');
const floorsSuccess = ref('');

const syncDraftFloorsFromEstablishment = () => {
  draftFloors.value = sanitizeEstablishmentFloors(establishment.value?.pisos);
};

const isFloorsDirty = computed(() => {
  const saved = sanitizeEstablishmentFloors(establishment.value?.pisos);
  return JSON.stringify(draftFloors.value) !== JSON.stringify(saved);
});

const unusedFloorSuggestions = computed(() => {
  const existing = new Set(draftFloors.value.map((f) => normalizePanelSearch(f)));
  return ESTABLISHMENT_FLOOR_SUGGESTIONS.filter((s) => !existing.has(normalizePanelSearch(s))).slice(0, 7);
});

const toggleFloorsEditor = () => {
  isFloorsEditorOpen.value = !isFloorsEditorOpen.value;
  floorsError.value = '';
  floorsSuccess.value = '';
  if (isFloorsEditorOpen.value) {
    syncDraftFloorsFromEstablishment();
  }
};

const addDraftFloor = (raw: string) => {
  floorsError.value = '';
  floorsSuccess.value = '';
  const clean = sanitizeEstablishmentFloorLabel(raw);
  if (!clean) return;
  const next = sanitizeEstablishmentFloors([...draftFloors.value, clean]);
  if (next.length === draftFloors.value.length) {
    floorsError.value = `O piso "${clean}" já está na lista.`;
    return;
  }
  draftFloors.value = next;
  if (raw === newFloorInput.value) {
    newFloorInput.value = '';
  }
};

const removeDraftFloor = (idx: number) => {
  floorsError.value = '';
  floorsSuccess.value = '';
  draftFloors.value = draftFloors.value.filter((_, i) => i !== idx);
};

const savePartnerFloors = async () => {
  if (!activeEstablishmentId.value || isSavingFloors.value) return;
  isSavingFloors.value = true;
  floorsError.value = '';
  floorsSuccess.value = '';
  try {
    const updated = await updateEstablishmentFloorsInFirebase(
      activeEstablishmentId.value,
      draftFloors.value
    );
    establishment.value = updated;
    syncDraftFloorsFromEstablishment();
    floorsSuccess.value = `${updated.pisos.length} piso(s) salvos e já disponíveis ao registrar ocorrências neste local.`;
    announceSr(floorsSuccess.value);
  } catch (err: any) {
    floorsError.value = err?.message || 'Não foi possível salvar os pisos agora.';
  } finally {
    isSavingFloors.value = false;
  }
};

// Som opcional (desligado por padrão; usa Web Audio API sem arquivos externos)
const soundAlertEnabled = ref(false);

const playAlertChime = () => {
  if (!soundAlertEnabled.value || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration + 0.02);
    };
    playTone(659.25, 0, 0.16);
    playTone(880, 0.14, 0.22);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Áudio bloqueado pelo navegador; segue apenas visualmente
  }
};

const toggleSoundAlert = () => {
  soundAlertEnabled.value = !soundAlertEnabled.value;
  if (soundAlertEnabled.value) {
    playAlertChime();
    announceSr('Som de alerta ativado para novas ocorrências.');
  } else {
    announceSr('Som de alerta desativado.');
  }
};

// Estado do formulário inline de atuação
const actionStep = ref<'edit' | 'confirm'>('edit');
const actionNote = ref('');
const noteError = ref('');
const noteSubmitted = ref(false);
const optionalPhotoDataUrl = ref('');
const optPhotoError = ref('');
const optPhotoMaskSummary = ref('Filtro de privacidade aplicado');
const isProcessingOptPhoto = ref(false);
const pendingRawOptPhoto = ref<File | null>(null);
const canRetryOptPhotoPrivacy = ref(false);
const showOptPhotoCamera = ref(false);
const actionError = ref('');
const actionSuccessMsg = ref('');
const isSubmittingAction = ref(false);

const isOutOfScopeOpen = ref(false);
const outOfScopeReason = ref<EstablishmentOutOfScopeReason>('via_publica');

const trimmedNoteLen = computed(() => actionNote.value.trim().length);

const clearOptionalPhoto = () => {
  optionalPhotoDataUrl.value = '';
  pendingRawOptPhoto.value = null;
  canRetryOptPhotoPrivacy.value = false;
  optPhotoError.value = '';
  optPhotoMaskSummary.value = 'Filtro de privacidade aplicado';
};

const resetActionDraft = () => {
  actionStep.value = 'edit';
  actionNote.value = '';
  noteError.value = '';
  noteSubmitted.value = false;
  clearOptionalPhoto();
  showOptPhotoCamera.value = false;
  actionError.value = '';
  isOutOfScopeOpen.value = false;
  outOfScopeReason.value = 'via_publica';
};

const getItemBucket = (inc: ReportedIncident): QueueBucket => {
  if (String(inc.estabelecimento_status || '').toLowerCase() === 'fora_perimetro') {
    return 'out';
  }
  const state = resolveEstablishmentPublicState(inc, nowDate.value);
  if (state === 'notificada') return 'pending';
  if (state === 'atuou') return 'acted';
  return 'expired';
};

const getBucketMeta = (
  bucket: QueueBucket
): { label: string; publicLabel: string; icon: PanelIconName } => {
  if (bucket === 'pending') {
    return { label: 'Pendente hoje', publicLabel: 'Administração notificada', icon: 'bell' };
  }
  if (bucket === 'acted') {
    return { label: 'Atuada', publicLabel: 'Administração atuou', icon: 'shield-check' };
  }
  if (bucket === 'expired') {
    return { label: 'Não resolvida', publicLabel: 'Sem atuação no dia', icon: 'clock' };
  }
  return { label: 'Fora do perímetro', publicLabel: 'Fora do perímetro', icon: 'ban' };
};

const formatFullAddress = (est: PartnerEstablishment): string => {
  return [[est.endereco, est.bairro].filter(Boolean).join(' - '), [est.cidade, est.estado].filter(Boolean).join('/')]
    .filter(Boolean)
    .join(' · ');
};

const bucketCounts = computed(() => {
  let pending = 0;
  let acted = 0;
  let expired = 0;
  let out = 0;
  for (const inc of incidents.value) {
    const b = getItemBucket(inc);
    if (b === 'pending') pending++;
    else if (b === 'acted') acted++;
    else if (b === 'expired') expired++;
    else out++;
  }
  return { pending, acted, expired, out };
});

const kpis = computed(() => {
  const { pending, acted, expired } = bucketCounts.value;
  const inPerimeterTotal = acted + expired + pending;
  const slaRatePct = inPerimeterTotal > 0 ? Math.round((acted / inPerimeterTotal) * 100) : null;

  let totalRespMs = 0;
  let respCount = 0;
  for (const inc of incidents.value) {
    if (getItemBucket(inc) !== 'acted' || !inc.estabelecimento_atuou_em) continue;
    const start = new Date(inc.timestamp).getTime();
    const end = new Date(inc.estabelecimento_atuou_em).getTime();
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      totalRespMs += end - start;
      respCount++;
    }
  }
  let avgResponseLabel = '—';
  if (respCount > 0) {
    const avgMin = Math.max(1, Math.round(totalRespMs / respCount / 60000));
    if (avgMin < 60) {
      avgResponseLabel = `${avgMin} min`;
    } else {
      const h = Math.floor(avgMin / 60);
      const m = avgMin % 60;
      avgResponseLabel = m > 0 ? `${h}h ${m}min` : `${h}h`;
    }
  }

  return {
    pendingToday: pending,
    acted,
    expired,
    slaRatePct,
    avgResponseLabel
  };
});

watch(
  () => bucketCounts.value.pending,
  (count) => {
    emit('pending-count', count);
    if (typeof document !== 'undefined' && props.active) {
      document.title =
        count > 0 ? `(${count}) Painel · Multei` : 'Painel de Averiguação | Multei • Vale PcD';
    }
  },
  { immediate: true }
);

const statusFilterTabs = computed(() => [
  { id: 'pending' as QueueBucket, label: 'Pendentes hoje', count: bucketCounts.value.pending, tone: 'notified' },
  { id: 'acted' as QueueBucket, label: 'Atuadas', count: bucketCounts.value.acted, tone: 'acted' },
  { id: 'expired' as QueueBucket, label: 'Não resolvidas', count: bucketCounts.value.expired, tone: 'expired' },
  { id: 'out' as QueueBucket, label: 'Fora do perímetro', count: bucketCounts.value.out, tone: 'neutral' }
]);

const filteredIncidents = computed(() => {
  const q = normalizePanelSearch(searchQuery.value);
  return incidents.value.filter((inc) => {
    if (getItemBucket(inc) !== activeFilter.value) return false;
    if (q) {
      const hay = normalizePanelSearch(
        [inc.id, inc.rua, inc.bairro, inc.descricao, inc.estabelecimento_nota].filter(Boolean).join(' ')
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });
});

const selectedIncident = computed(
  () => incidents.value.find((i) => i.id === selectedIncidentId.value) || null
);

const selectedBucket = computed<QueueBucket>(() =>
  selectedIncident.value ? getItemBucket(selectedIncident.value) : 'pending'
);

const selectedDeadlineInfo = computed(() =>
  getSameDayDeadlineInfo(selectedIncident.value?.timestamp, nowDate.value)
);

const selectedResponseDuration = computed(() =>
  formatResponseDuration(
    selectedIncident.value ? String(selectedIncident.value.timestamp) : '',
    selectedIncident.value?.estabelecimento_atuou_em
  )
);

const selectedPhotos = computed<PanelLightboxPhoto[]>(() => {
  const inc = selectedIncident.value;
  if (!inc || inc.em_revisao_denuncia) return [];
  const urls =
    Array.isArray(inc.fotosUrls) && inc.fotosUrls.length > 0
      ? inc.fotosUrls
      : [inc.fotoUrl || inc.maskedImageUrl, inc.fotoUrl2].filter(Boolean);
  return urls.map((url, idx) => ({
    url: String(url),
    alt: `Foto ${idx + 1} da ocorrência em ${inc.rua || 'local cadastrado'}`
  }));
});

const emptyStateTitle = computed(() => {
  if (searchQuery.value.trim()) return 'Nenhuma ocorrência encontrada para esta busca';
  if (activeFilter.value === 'pending') return 'Nenhuma ocorrência pendente hoje';
  if (activeFilter.value === 'acted') return 'Nenhuma atuação registrada ainda';
  if (activeFilter.value === 'expired') return 'Nenhuma ocorrência vencida sem atuação';
  return 'Nenhuma ocorrência marcada fora do perímetro';
});

const emptyStateDesc = computed(() => {
  if (searchQuery.value.trim()) return 'Limpe o campo de busca ou troque o filtro de situação acima.';
  if (activeFilter.value === 'pending') {
    return 'O monitoramento em tempo real está ativo no endereço e raio cadastrados. Novos registros aparecem automaticamente aqui.';
  }
  if (activeFilter.value === 'acted') {
    return 'Quando sua equipe verificar e registrar uma atuação no dia da ocorrência, o histórico aparecerá aqui.';
  }
  if (activeFilter.value === 'expired') {
    return 'Todas as ocorrências recebidas tiveram atuação dentro do dia ou ainda estão no prazo.';
  }
  return 'Registros de vias públicas ou imóveis vizinhos descartados pela equipe aparecem nesta aba para auditoria.';
});

const selectIncident = (inc: ReportedIncident, opts?: { openDetail?: boolean }) => {
  if (selectedIncidentId.value !== inc.id) {
    selectedIncidentId.value = inc.id || null;
    resetActionDraft();
    actionSuccessMsg.value = '';
  }
  if (opts?.openDetail && isMobile.value) {
    mobileDetailOpen.value = true;
  }
};

watch(filteredIncidents, (list) => {
  if (list.length === 0) {
    selectedIncidentId.value = null;
    return;
  }
  if (!list.some((i) => i.id === selectedIncidentId.value)) {
    selectedIncidentId.value = list[0]?.id || null;
    resetActionDraft();
  }
});

const applyActionPreset = (text: string) => {
  actionNote.value = text;
  noteError.value = '';
  void nextTick(() => noteInputRef.value?.focus());
};

// Sempre aplica o filtro automático de privacidade (IA + borrão de rostos e placas, fail-closed LGPD)
const processOptionalPhotoWithPrivacy = async (file: File) => {
  optPhotoError.value = '';
  actionError.value = '';
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    optPhotoError.value = 'Envie apenas imagem JPG, PNG ou WebP.';
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    optPhotoError.value = 'A imagem deve ter no máximo 10 MB.';
    return;
  }

  pendingRawOptPhoto.value = file;
  canRetryOptPhotoPrivacy.value = false;
  optionalPhotoDataUrl.value = '';
  isProcessingOptPhoto.value = true;
  try {
    const optimizedBase64 = await prepareImageForGemini(file);

    if (!geminiClient) {
      optPhotoError.value = OPT_PHOTO_PRIVACY_BLOCK_MSG;
      canRetryOptPhotoPrivacy.value = true;
      announceSr(optPhotoError.value);
      return;
    }

    const analysis = await analyzeIncidentImage(geminiClient, optimizedBase64, 'urbana');
    if (analysis.apiError) {
      optPhotoError.value = OPT_PHOTO_PRIVACY_BLOCK_MSG;
      canRetryOptPhotoPrivacy.value = true;
      announceSr(optPhotoError.value);
      return;
    }

    if (analysis.isAiGenerated) {
      pendingRawOptPhoto.value = null;
      optPhotoError.value =
        'Fotos geradas por inteligência artificial não são aceitas. Envie uma foto real tirada no local.';
      announceSr(optPhotoError.value);
      return;
    }
    if (!analysis.isAppropriate) {
      pendingRawOptPhoto.value = null;
      optPhotoError.value = 'A imagem enviada contém conteúdo impróprio e não pôde ser aceita.';
      announceSr(optPhotoError.value);
      return;
    }

    const plates = Array.isArray(analysis.plates) ? analysis.plates : [];
    const faces = Array.isArray(analysis.faces) ? analysis.faces : [];
    const maskedWebp = await blurSensitiveContentAndCompress(optimizedBase64, plates, faces);
    optionalPhotoDataUrl.value = maskedWebp;
    pendingRawOptPhoto.value = null;
    canRetryOptPhotoPrivacy.value = false;

    const parts: string[] = [];
    if (faces.length > 0) parts.push(`${faces.length} ${faces.length === 1 ? 'rosto' : 'rostos'}`);
    if (plates.length > 0) parts.push(`${plates.length} ${plates.length === 1 ? 'placa' : 'placas'}`);
    optPhotoMaskSummary.value =
      parts.length > 0
        ? `Filtro de privacidade aplicado (${parts.join(' e ')} ocultado${parts.length > 1 || faces.length + plates.length > 1 ? 's' : ''})`
        : 'Filtro de privacidade verificado (nenhum rosto ou placa exposto)';
    announceSr(optPhotoMaskSummary.value);
  } catch {
    optionalPhotoDataUrl.value = '';
    optPhotoError.value = OPT_PHOTO_PRIVACY_BLOCK_MSG;
    canRetryOptPhotoPrivacy.value = true;
    announceSr(optPhotoError.value);
  } finally {
    isProcessingOptPhoto.value = false;
  }
};

const retryOptionalPhotoPrivacyCheck = async () => {
  if (!pendingRawOptPhoto.value || isProcessingOptPhoto.value) return;
  await processOptionalPhotoWithPrivacy(pendingRawOptPhoto.value);
};

const handleOptionalPhotoChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  await processOptionalPhotoWithPrivacy(file);
};

const handleOptionalCameraPhoto = async (file: File) => {
  showOptPhotoCamera.value = false;
  if (!file) return;
  await processOptionalPhotoWithPrivacy(file);
};

const goToActionConfirm = async () => {
  noteSubmitted.value = true;
  noteError.value = '';
  actionError.value = '';
  if (isProcessingOptPhoto.value) return;
  if (canRetryOptPhotoPrivacy.value && pendingRawOptPhoto.value && !optionalPhotoDataUrl.value) {
    optPhotoError.value =
      'Conclua o filtro de privacidade da foto anexada ou clique em “Descartar foto” para publicar sem imagem.';
    return;
  }
  if (trimmedNoteLen.value < MIN_ESTABLISHMENT_NOTE_LEN) {
    noteError.value = `Escreva uma nota objetiva com pelo menos ${MIN_ESTABLISHMENT_NOTE_LEN} caracteres explicando o que foi feito.`;
    await nextTick();
    noteInputRef.value?.focus();
    return;
  }
  actionStep.value = 'confirm';
  await nextTick();
  confirmBoxRef.value?.scrollIntoView({ block: 'nearest' });
};

const submitAction = async () => {
  const target = selectedIncident.value;
  if (!target?.id || !activeEstablishmentId.value || isSubmittingAction.value || isProcessingOptPhoto.value) return;
  isSubmittingAction.value = true;
  actionError.value = '';
  try {
    const serverPhoto = optionalPhotoDataUrl.value
      ? await resizeImageForServer(optionalPhotoDataUrl.value)
      : undefined;
    const updated = await recordEstablishmentActionInFirebase({
      ocorrenciaId: target.id,
      establishmentId: activeEstablishmentId.value,
      nota: actionNote.value,
      fotoBase64: serverPhoto
    });
    const idx = incidents.value.findIndex((i) => i.id === updated.id);
    if (idx >= 0) incidents.value[idx] = updated;
    resetActionDraft();
    activeFilter.value = 'acted';
    selectedIncidentId.value = updated.id || null;
    actionSuccessMsg.value = 'Atuação publicada! A ocorrência agora exibe o selo “Administração atuou” no mapa público.';
    announceSr(actionSuccessMsg.value);
    emit('data-changed');
  } catch (err: any) {
    actionError.value = err?.message || 'Não foi possível publicar a atuação agora. Tente novamente.';
  } finally {
    isSubmittingAction.value = false;
  }
};

const submitOutOfScope = async () => {
  const target = selectedIncident.value;
  if (!target?.id || !activeEstablishmentId.value || isSubmittingAction.value) return;
  isSubmittingAction.value = true;
  actionError.value = '';
  try {
    const updated = await markIncidentOutOfEstablishmentPerimeterInFirebase({
      ocorrenciaId: target.id,
      establishmentId: activeEstablishmentId.value,
      motivo: outOfScopeReason.value
    });
    const idx = incidents.value.findIndex((i) => i.id === updated.id);
    if (idx >= 0) incidents.value[idx] = updated;
    resetActionDraft();
    activeFilter.value = 'out';
    selectedIncidentId.value = updated.id || null;
    actionSuccessMsg.value = 'Ocorrência marcada como fora do perímetro. O selo público de notificação foi removido.';
    announceSr(actionSuccessMsg.value);
    emit('data-changed');
  } catch (err: any) {
    actionError.value = err?.message || 'Não foi possível atualizar a ocorrência.';
  } finally {
    isSubmittingAction.value = false;
  }
};

const loadData = async (opts?: { silent?: boolean; playSoundOnNew?: boolean }) => {
  const estId = activeEstablishmentId.value;
  if (!estId) return;
  const prevPendingIds = new Set(
    incidents.value.filter((i) => getItemBucket(i) === 'pending').map((i) => i.id)
  );
  if (!opts?.silent) isLoading.value = true;
  loadError.value = '';
  try {
    const [est, list] = await Promise.all([
      fetchEstablishmentByIdFromFirebase(estId),
      fetchEstablishmentIncidentsFromFirebase(estId)
    ]);
    establishment.value = est;
    if (!isFloorsEditorOpen.value) {
      syncDraftFloorsFromEstablishment();
    }
    incidents.value = list;
    hasLoadedOnce.value = true;

    if (opts?.playSoundOnNew) {
      const hasNewPending = list.some(
        (i) => getItemBucket(i) === 'pending' && i.id && !prevPendingIds.has(i.id)
      );
      if (hasNewPending) {
        playAlertChime();
      }
    }

    if (!selectedIncidentId.value && filteredIncidents.value.length > 0) {
      selectedIncidentId.value = filteredIncidents.value[0]?.id || null;
    }
  } catch {
    if (!opts?.silent) {
      loadError.value = 'Não foi possível carregar as ocorrências deste estabelecimento. Tente novamente.';
    }
  } finally {
    if (!opts?.silent) isLoading.value = false;
  }
};

const handleSimulateLiveIncident = async () => {
  if (!activeEstablishmentId.value || isSimulating.value) return;
  isSimulating.value = true;
  actionSuccessMsg.value = '';
  try {
    const created = await mockSimulateIncomingEstablishmentIncident(activeEstablishmentId.value);
    await loadData({ silent: true, playSoundOnNew: true });
    activeFilter.value = 'pending';
    selectedIncidentId.value = created.id || null;
    resetActionDraft();
    announceSr('Nova ocorrência simulada recebida na fila pendente de hoje.');
    emit('data-changed');
  } finally {
    isSimulating.value = false;
  }
};

let silentRefreshTimer: ReturnType<typeof setTimeout> | null = null;
const scheduleSilentRefresh = () => {
  if (silentRefreshTimer) clearTimeout(silentRefreshTimer);
  silentRefreshTimer = setTimeout(() => {
    silentRefreshTimer = null;
    void loadData({ silent: true, playSoundOnNew: true });
  }, 400);
};

const focusIncident = async (ocorrenciaId?: string) => {
  await loadData({ silent: true });
  if (!ocorrenciaId) return;
  const found = incidents.value.find((i) => i.id === ocorrenciaId);
  if (found) {
    activeFilter.value = getItemBucket(found);
    selectIncident(found, { openDetail: true });
  }
};

const ensureLoaded = async () => {
  if (!hasLoadedOnce.value) {
    await loadData();
  }
};

const resetState = () => {
  establishment.value = null;
  incidents.value = [];
  hasLoadedOnce.value = false;
  selectedIncidentId.value = null;
  resetActionDraft();
  actionSuccessMsg.value = '';
};

let unregisterDirty: (() => void) | null = null;

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mobileMql = window.matchMedia(MOBILE_QUERY);
    isMobile.value = mobileMql.matches;
    mobileMql.addEventListener?.('change', (e) => {
      isMobile.value = e.matches;
      if (!e.matches) mobileDetailOpen.value = false;
    });
  }
  clockTimer = setInterval(() => {
    nowTick.value = Date.now();
  }, 60_000);
  unregisterDirty =
    registerDirtyChecker?.('estabelecimento_fila', () => actionNote.value.trim().length > 0) || null;
  if (props.active && activeEstablishmentId.value) {
    void loadData();
  }
});

onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer);
  if (silentRefreshTimer) clearTimeout(silentRefreshTimer);
  unregisterDirty?.();
});

defineExpose({
  ensureLoaded,
  refresh: loadData,
  scheduleSilentRefresh,
  focusIncident,
  resetState
});
</script>

<style scoped>
.estab-panel-section {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.user-card-primary-btn {
  display: block;
  width: 100%;
  margin: 0.2rem 0 0.05rem;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.user-card-primary-btn::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 12px;
}

.user-card-primary-btn:focus-visible {
  outline: none;
}

.user-card-primary-btn:focus-visible::after {
  outline: 2.5px solid var(--pp-accent);
  outline-offset: 2px;
}

.btn-user-quick {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 38px;
  padding: 0.35rem 0.78rem;
  border-radius: 8px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-user-quick:hover:not(:disabled) {
  background: var(--pp-surface-hover);
}

.btn-user-quick-danger {
  border-color: var(--pp-red-border);
  color: var(--pp-red-text);
  background: var(--pp-red-bg);
}

.btn-save-user {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.65rem 1.35rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-save-user:hover:not(:disabled) {
  background: var(--pp-accent-hover);
  border-color: var(--pp-accent-hover);
}

.btn-save-user:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.field-inline-error {
  margin: 0.15rem 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pp-red-text);
}

.delete-confirm-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.55rem;
}

.btn-confirm-warn,
.btn-cancel-delete {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 44px;
  padding: 0.48rem 1rem;
  border-radius: 9999px;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-confirm-warn {
  border: 1.5px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.btn-cancel-delete {
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
}

.estab-sub-sep {
  margin: 0 0.4rem;
  opacity: 0.55;
}

.estab-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.btn-simulate-live {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 1rem;
  border-radius: 9999px;
  border: 1.5px solid var(--pp-accent-ink);
  background: var(--pp-selected-bg);
  color: var(--pp-accent-ink);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-sound-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0 0.95rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  color: var(--pp-text-secondary);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-floors-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0 0.95rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-floors-toggle.is-open {
  border-color: var(--pp-accent-ink);
  background: var(--pp-selected-bg);
  color: var(--pp-accent-ink);
}

.estab-floors-panel {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding: 1.15rem 1.25rem;
  border-radius: 16px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
}

.estab-floors-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.estab-floors-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.estab-floors-desc {
  margin: 0.2rem 0 0;
  font-size: 0.84rem;
  color: var(--pp-text-secondary);
  line-height: 1.45;
}

.estab-floors-add-row {
  display: flex;
  align-items: flex-end;
  gap: 0.6rem;
}

.estab-floors-input-field {
  flex: 1 1 auto;
  min-width: 0;
}

.estab-btn-add-floor {
  min-height: 44px;
  padding: 0 1rem;
  white-space: nowrap;
}

.estab-floor-suggestions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.estab-floor-sug-label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.estab-floor-sug-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 32px;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  border: 1px dashed var(--pp-border-strong);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.estab-floor-sug-chip:hover:not(:disabled) {
  border-color: var(--pp-accent-ink);
  background: var(--pp-selected-bg);
}

.estab-floors-empty {
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  background: var(--pp-surface-alt);
  color: var(--pp-text-secondary);
  font-size: 0.84rem;
}

.estab-floors-chip-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.estab-floor-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.32rem 0.45rem 0.32rem 0.72rem;
  border-radius: 9999px;
  background: rgba(57, 87, 128, 0.12);
  color: #395780;
  border: 1px solid rgba(57, 87, 128, 0.28);
  font-size: 0.82rem;
  font-weight: 600;
}

:global(.painel-page.theme-dark .estab-floor-chip),
:global([data-theme="dark"] .painel-page .estab-floor-chip) {
  background: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
  border-color: rgba(208, 228, 255, 0.32);
}

.estab-floor-chip-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.estab-floor-chip-remove:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.1);
}

.estab-floors-footer {
  display: flex;
  justify-content: flex-end;
}

.estab-queue-floor-pill {
  margin: 0;
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 0.3rem;
  padding: 0.16rem 0.55rem;
  border-radius: 9999px;
  font-size: 0.76rem;
  font-weight: 700;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  color: var(--pp-text-primary);
}

.estab-meta-floor-highlight {
  font-weight: 700;
  color: var(--pp-accent-ink);
}

.btn-sound-toggle.is-on {
  border-color: rgba(57, 87, 128, 0.45);
  background: rgba(57, 87, 128, 0.1);
  color: #395780;
}

:global(.painel-page.theme-dark .btn-sound-toggle.is-on),
:global([data-theme="dark"] .painel-page .btn-sound-toggle.is-on) {
  border-color: rgba(208, 228, 255, 0.4);
  background: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
}

/* 4 KPIs planos de nível único */
.estab-kpi-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.85rem;
}

.estab-kpi-item {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.95rem 1.05rem;
  border-radius: 14px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
}

.estab-kpi-item.is-pending-alert {
  border-color: rgba(57, 87, 128, 0.45);
  background: rgba(57, 87, 128, 0.06);
}

:global(.painel-page.theme-dark .estab-kpi-item.is-pending-alert),
:global([data-theme="dark"] .painel-page .estab-kpi-item.is-pending-alert) {
  border-color: rgba(208, 228, 255, 0.35);
  background: rgba(208, 228, 255, 0.08);
}

.estab-kpi-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.estab-kpi-value {
  font-size: 1.55rem;
  font-weight: 800;
  line-height: 1.15;
  color: var(--pp-text-primary);
}

.estab-kpi-item.is-pending-alert .estab-kpi-value {
  color: #395780;
}

:global(.painel-page.theme-dark .estab-kpi-item.is-pending-alert .estab-kpi-value),
:global([data-theme="dark"] .painel-page .estab-kpi-item.is-pending-alert .estab-kpi-value) {
  color: #d0e4ff;
}

.estab-kpi-item.is-acted .estab-kpi-value {
  color: var(--pp-green-text);
}

.estab-kpi-item.is-expired .estab-kpi-value {
  color: var(--pp-red-text);
}

.estab-kpi-pct {
  font-size: 0.92rem;
  font-weight: 700;
  opacity: 0.85;
}

.estab-kpi-note {
  font-size: 0.76rem;
  color: var(--pp-text-secondary);
}

/* Barra de filtros */
.estab-filter-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.estab-status-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.estab-filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 0.95rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.estab-filter-pill.is-active {
  background: var(--pp-accent);
  border-color: var(--pp-accent);
  color: var(--pp-accent-text);
}

.estab-pill-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 0.4rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 700;
  background: var(--pp-tab-badge-bg);
  color: var(--pp-text-primary);
}

.estab-filter-pill.is-active .estab-pill-count {
  background: var(--pp-tab-badge-active-bg);
  color: #ffffff;
}

.estab-search-wrap {
  position: relative;
  flex: 1 1 240px;
  max-width: 340px;
}

/* Master-detail */
.estab-master-detail {
  display: grid;
  grid-template-columns: minmax(300px, 380px) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.estab-queue-column {
  padding: 0.9rem;
}

.estab-queue-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.estab-queue-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.9rem 0.95rem;
  border-radius: 12px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.estab-queue-card:hover {
  border-color: var(--pp-border-strong);
}

.estab-queue-card.is-selected {
  border-color: var(--pp-selected-border);
  background: var(--pp-selected-bg);
}

.estab-queue-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.estab-queue-card-btn {
  text-align: left;
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.estab-queue-excerpt {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.estab-queue-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

.estab-queue-time {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-weight: 600;
}

/* Badges semânticos (Manual da Marca) */
.estab-state-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.22rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1.25;
}

.estab-state-chip.is-pending {
  background: rgba(57, 87, 128, 0.12);
  color: #395780;
  border: 1px solid rgba(57, 87, 128, 0.28);
}

:global(.painel-page.theme-dark .estab-state-chip.is-pending),
:global([data-theme="dark"] .painel-page .estab-state-chip.is-pending) {
  background: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
  border-color: rgba(208, 228, 255, 0.34);
}

.estab-state-chip.is-acted {
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.estab-state-chip.is-expired {
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
  border: 1px solid var(--pp-red-border);
}

.estab-state-chip.is-out {
  background: var(--pp-surface-alt);
  color: var(--pp-text-secondary);
  border: 1px solid var(--pp-border);
}

/* Detalhe à direita */
.estab-detail-empty {
  padding: 2.5rem 1.25rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  color: var(--pp-text-secondary);
}

.estab-detail-card {
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.estab-detail-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.estab-detail-badges,
.estab-detail-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.estab-deadline-bar {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.75rem 0.95rem;
  border-radius: 12px;
  background: rgba(57, 87, 128, 0.1);
  border: 1px solid rgba(57, 87, 128, 0.25);
  color: #395780;
  font-size: 0.86rem;
  line-height: 1.45;
}

:global(.painel-page.theme-dark .estab-deadline-bar),
:global([data-theme="dark"] .painel-page .estab-deadline-bar) {
  background: rgba(208, 228, 255, 0.12);
  border-color: rgba(208, 228, 255, 0.3);
  color: #d0e4ff;
}

.estab-deadline-bar.is-urgent {
  background: var(--pp-amber-bg);
  border-color: var(--pp-amber-border);
  color: var(--pp-amber-text);
}

.estab-photo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
}

.estab-photo-thumb-btn {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid var(--pp-border);
  border-radius: 12px;
  overflow: hidden;
  background: var(--pp-surface-alt);
  cursor: pointer;
}

.estab-photo-thumb-btn.is-compact {
  max-width: 240px;
}

.estab-photo-thumb {
  width: 100%;
  height: 190px;
  object-fit: cover;
  display: block;
}

.estab-photo-zoom-pill {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.6rem;
  border-radius: 9999px;
  background: rgba(15, 18, 26, 0.8);
  color: #ffffff;
  font-size: 0.74rem;
  font-weight: 600;
}

.estab-photo-hidden {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.9rem 1rem;
  border-radius: 12px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
  color: var(--pp-text-secondary);
  font-size: 0.86rem;
}

.estab-meta-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem 1.25rem;
  margin: 0;
}

.estab-meta-row {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.estab-meta-row dt {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.estab-meta-row dd {
  margin: 0;
  font-size: 0.9rem;
  color: var(--pp-text-primary);
  line-height: 1.45;
}

.estab-section-divider {
  height: 1px;
  background: var(--pp-border);
}

/* Área de ação inline */
.estab-action-zone {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.estab-action-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.estab-action-hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--pp-text-secondary);
  line-height: 1.5;
}

.estab-presets-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.estab-preset-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 36px;
  padding: 0.35rem 0.75rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.estab-preset-chip:hover:not(:disabled) {
  border-color: var(--pp-accent-ink);
  background: var(--pp-selected-bg);
}

.estab-lgpd-hint {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0 0 0.35rem;
  font-size: 0.8rem;
  color: var(--pp-text-secondary);
}

.estab-textarea {
  min-height: 108px;
  resize: vertical;
  line-height: 1.5;
}

.estab-char-counter {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

.estab-char-counter.is-short {
  color: var(--pp-red-text);
  font-weight: 600;
}

.estab-optional-photo-block {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.estab-optional-photo-top {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.4rem;
}

.estab-optional-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--pp-green-text);
}

.estab-opt-photo-triggers {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.estab-opt-photo-processing {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.65rem 0.9rem;
  border-radius: 10px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--pp-text-primary);
}

.estab-spinner-dot {
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  border: 2px solid var(--pp-border-strong);
  border-top-color: var(--pp-accent);
  animation: estab-spin 0.75s linear infinite;
  flex-shrink: 0;
}

@keyframes estab-spin {
  to {
    transform: rotate(360deg);
  }
}

.estab-opt-photo-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
}

.estab-opt-photo-thumb-btn {
  padding: 0;
  border: 0;
  background: transparent;
  border-radius: 10px;
  cursor: zoom-in;
  flex-shrink: 0;
}

.estab-opt-photo-meta {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
  flex: 1 1 180px;
}

.estab-privacy-applied-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  align-self: flex-start;
  padding: 0.24rem 0.6rem;
  border-radius: 9999px;
  background: var(--pp-green-bg);
  border: 1px solid var(--pp-green-border);
  color: var(--pp-green-text);
  font-size: 0.76rem;
  font-weight: 700;
}

.estab-opt-photo-actions,
.estab-opt-photo-retry-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.estab-opt-photo-error-box {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.estab-confirm-photo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.2rem;
}

.estab-opt-photo-img {
  width: 96px;
  height: 72px;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid var(--pp-border);
  display: block;
}

.estab-primary-action-row {
  display: flex;
  justify-content: flex-start;
  padding-top: 0.2rem;
}

.estab-confirm-preview {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding: 1.05rem 1.1rem;
  border-radius: 12px;
  border: 1px solid var(--pp-green-border);
  background: var(--pp-green-bg);
}

.estab-confirm-heading {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.estab-confirm-sub {
  margin: 0;
  font-size: 0.84rem;
  color: var(--pp-text-secondary);
}

.estab-public-preview-strip {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
  padding: 0.85rem 0.95rem;
  border-radius: 10px;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
}

.estab-preview-note-text {
  margin: 0;
  font-size: 0.9rem;
  color: var(--pp-text-primary);
  line-height: 1.5;
}

.btn-confirm-acted {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 1.25rem;
  border: 0;
  border-radius: 9999px;
  background: #166534;
  color: #ffffff;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
}

:global(.painel-page.theme-dark .btn-confirm-acted),
:global([data-theme="dark"] .painel-page .btn-confirm-acted) {
  background: #caf8ce;
  color: #0f121a;
}

/* Fora do perímetro */
.estab-out-of-scope-section {
  padding-top: 0.85rem;
  border-top: 1px solid var(--pp-border);
}

.btn-out-of-scope-trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.4rem 0.25rem;
  border: 0;
  background: transparent;
  color: var(--pp-text-secondary);
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.btn-out-of-scope-trigger:hover {
  color: var(--pp-text-primary);
}

.estab-out-of-scope-box {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  border-radius: 12px;
  border: 1px solid var(--pp-amber-border);
  background: var(--pp-amber-bg);
}

.estab-out-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.estab-out-desc {
  margin: 0;
  font-size: 0.84rem;
  color: var(--pp-text-secondary);
  line-height: 1.45;
}

.estab-reason-fieldset {
  border: 0;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.estab-reason-option {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.65rem 0.8rem;
  border-radius: 10px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  cursor: pointer;
}

.estab-reason-option.is-checked {
  border-color: var(--pp-accent-ink);
}

.estab-reason-texts {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.85rem;
  color: var(--pp-text-primary);
}

.estab-reason-texts span {
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

/* Estados somente leitura */
.estab-readonly-block {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 1rem 1.1rem;
  border-radius: 12px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
}

.estab-readonly-block.is-acted {
  background: var(--pp-green-bg);
  border-color: var(--pp-green-border);
}

.estab-readonly-block.is-expired {
  background: var(--pp-red-bg);
  border-color: var(--pp-red-border);
}

.estab-readonly-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.estab-readonly-time {
  font-size: 0.8rem;
  color: var(--pp-text-secondary);
}

.estab-published-note {
  margin: 0;
  font-size: 0.94rem;
  line-height: 1.55;
  color: var(--pp-text-primary);
}

.estab-readonly-copy {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.55;
  color: var(--pp-text-primary);
}

@media (max-width: 1040px) {
  .estab-kpi-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .estab-master-detail {
    grid-template-columns: minmax(0, 1fr);
  }

  .estab-panel-section:not(.is-mobile-detail-open) .detail-column {
    display: none;
  }

  .estab-panel-section.is-mobile-detail-open .estab-queue-column {
    display: none;
  }

  .estab-meta-list {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .estab-spinner-dot {
    animation: none;
  }
}
</style>
