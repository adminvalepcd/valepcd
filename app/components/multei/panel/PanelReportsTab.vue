<template>
  <section
    v-show="active"
    ref="rootRef"
    class="moderation-tab-root"
    :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    aria-labelledby="reports-heading"
  >
    <!-- ABA 1 (EXCLUSIVA ADMIN): AVERIGUAÇÃO DE OCORRÊNCIAS REPORTADAS -->
    <header class="panel-header">
      <div>
        <h2 id="reports-heading" class="panel-main-title">Ocorrências reportadas</h2>
        <p class="panel-main-subtitle">
          Ocorrências reportadas pela comunidade continuam no mapa com a foto oculta (“Em revisão de reporte”) até você decidir: manter no mapa e voltar a mostrar a foto, ou remover do mapa.
        </p>
      </div>

      <div class="header-refresh-group">
        <button
          type="button"
          class="btn-refresh-list"
          :disabled="isLoadingReports"
          @click="loadReports"
        >
          <PanelIcon name="refresh" :size="15" />
          <span>{{ isLoadingReports ? 'Atualizando...' : 'Atualizar lista' }}</span>
        </button>
        <span v-if="lastUpdatedLabel" class="last-updated-label tabular-nums">{{ lastUpdatedLabel }}</span>
      </div>
    </header>

    <!-- Barra de Filtros -->
    <div class="occurrences-filter-bar" role="region" aria-label="Filtros de ocorrências reportadas">
      <div class="occurrences-filter-grid is-admin-grid">
        <!-- Busca por código, rua ou descrição (F13) -->
        <div class="form-field filter-field">
          <label for="filter-report-search" class="field-label">Buscar por código, rua ou descrição</label>
          <div class="bairro-search-wrap">
            <input
              id="filter-report-search"
              ref="searchInputRef"
              v-model="reportSearchQuery"
              type="search"
              placeholder="Código, rua, bairro ou motivo"
              class="field-input filter-input-with-clear"
            />
            <button
              v-if="reportSearchQuery"
              type="button"
              class="btn-inline-clear"
              aria-label="Limpar busca"
              @click="reportSearchQuery = ''"
            >
              <PanelIcon name="close" :size="15" />
            </button>
          </div>
        </div>

        <!-- Estado (UF) -->
        <div class="form-field filter-field">
          <label for="filter-report-estado" class="field-label">Estado (UF)</label>
          <select
            id="filter-report-estado"
            v-model="reportFilterEstado"
            class="field-input filter-select"
            @change="handleReportEstadoFilterChange"
          >
            <option value="">Todos os estados</option>
            <option v-for="uf in BRAZIL_STATES" :key="uf" :value="uf">
              {{ uf }}
            </option>
          </select>
        </div>

        <!-- Cidade (IBGE, limpa ao trocar UF — F15) -->
        <div class="form-field filter-field">
          <label for="filter-report-cidade" class="field-label">
            Cidade {{ reportFilterEstado ? `(${reportFilterEstado})` : '' }}
          </label>
          <MulteiCitySearchField
            v-model="reportFilterCidade"
            :uf="reportFilterEstado"
            input-id="filter-report-cidade"
            :allow-clear="true"
          />
        </div>

        <!-- Bairro -->
        <div class="form-field filter-field">
          <label for="filter-report-bairro" class="field-label">Bairro</label>
          <div class="bairro-search-wrap">
            <input
              id="filter-report-bairro"
              v-model="reportFilterBairro"
              type="text"
              list="report-bairros-datalist"
              placeholder="Todos os bairros"
              class="field-input filter-input-with-clear"
            />
            <button
              v-if="reportFilterBairro"
              type="button"
              class="btn-inline-clear"
              aria-label="Limpar filtro de bairro"
              @click="reportFilterBairro = ''"
            >
              <PanelIcon name="close" :size="15" />
            </button>
            <datalist id="report-bairros-datalist">
              <option v-for="b in availableReportBairros" :key="b" :value="b" />
            </datalist>
          </div>
        </div>

        <!-- Tipo de Ocorrência -->
        <div class="form-field filter-field">
          <label for="filter-report-natureza" class="field-label">Tipo de ocorrência</label>
          <select
            id="filter-report-natureza"
            v-model="reportFilterNatureza"
            class="field-input filter-select"
          >
            <option value="">Todos os tipos</option>
            <option value="transito">Infração de trânsito</option>
            <option value="urbana">Mobilidade urbana</option>
          </select>
        </div>

        <!-- Ordenação (F43) -->
        <div class="form-field filter-field">
          <label for="filter-report-sort" class="field-label">Ordenar por</label>
          <select
            id="filter-report-sort"
            v-model="reportSortBy"
            class="field-input filter-select"
          >
            <option value="oldest">Mais antigos primeiro</option>
            <option value="most_reported">Mais reportados</option>
            <option value="newest">Mais recentes</option>
          </select>
        </div>

        <!-- Filtro de resultado em Revisadas (F43) -->
        <div v-if="activeTab === 'revisadas'" class="form-field filter-field">
          <label for="filter-report-verdict" class="field-label">Resultado da revisão</label>
          <select
            id="filter-report-verdict"
            v-model="reportFilterVerdict"
            class="field-input filter-select"
          >
            <option value="">Todos os resultados</option>
            <option value="improcedente">Mantida no mapa</option>
            <option value="nao_duplicidade">Não é duplicidade</option>
            <option value="indefinido">Indefinido (agrupada)</option>
            <option value="procedente">Removida (procedente)</option>
            <option value="duplicidade">Removida (duplicidade)</option>
          </select>
        </div>
      </div>

      <div v-if="hasActiveReportFilters" class="filter-bar-footer">
        <span class="filter-active-summary">
          Exibindo <strong>{{ pendingItems.length + reviewedItems.length }}</strong> de <strong>{{ allReports.length }}</strong> ocorrências reportadas
        </span>
        <button
          type="button"
          class="btn-clear-all-filters"
          @click="clearReportFilters"
        >
          <PanelIcon name="close" :size="14" />
          <span>Limpar filtros</span>
        </button>
      </div>
    </div>

    <!-- Banner de erro ao carregar (F6) -->
    <div v-if="reportsLoadError" class="panel-load-error-banner" role="alert">
      <div class="panel-load-error-copy">
        <PanelIcon name="alert-triangle" :size="20" />
        <div>
          <strong>Erro ao carregar ocorrências reportadas</strong>
          <p>{{ reportsLoadError }}</p>
        </div>
      </div>
      <button type="button" class="btn-retry-load" :disabled="isLoadingReports" @click="loadReports">
        <PanelIcon name="refresh" :size="15" />
        <span>Tentar novamente</span>
      </button>
    </div>

    <!-- Skeleton no carregamento inicial (F63) -->
    <div
      v-if="isLoadingReports && allReports.length === 0"
      class="panel-skeleton-layout"
      role="status"
      aria-label="Carregando ocorrências reportadas"
    >
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-tabs"></div>
        <div class="panel-skeleton-line is-item"></div>
        <div class="panel-skeleton-line is-item"></div>
        <div class="panel-skeleton-line is-item"></div>
      </div>
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-title"></div>
        <div class="panel-skeleton-line is-media"></div>
        <div class="panel-skeleton-line"></div>
        <div class="panel-skeleton-line"></div>
      </div>
    </div>

    <!-- Layout Master-Detail -->
    <div
      v-else-if="!reportsLoadError || allReports.length > 0"
      class="master-detail-grid"
      :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    >
      <!-- COLUNA ESQUERDA: Lista de Ocorrências Reportadas -->
      <section class="master-column" aria-labelledby="reports-list-heading">
        <h3 id="reports-list-heading" class="sr-only">Lista de ocorrências reportadas</h3>

        <div class="filter-tabs" role="tablist" aria-label="Filtrar por status de revisão">
          <button
            v-for="tab in SUB_TABS"
            :id="`reports-subtab-${tab}`"
            :key="tab"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab ? 'true' : 'false'"
            aria-controls="reports-subpanel"
            :tabindex="activeTab === tab ? 0 : -1"
            class="filter-tab-btn"
            :class="{ 'is-active': activeTab === tab }"
            @click="selectTab(tab)"
            @keydown="onSubTabKeydown"
          >
            <span>{{ tab === 'pendentes' ? 'Pendentes' : 'Revisadas' }}</span>
            <span class="tab-counter">{{ tab === 'pendentes' ? pendingItems.length : reviewedItems.length }}</span>
          </button>
        </div>

        <div
          id="reports-subpanel"
          role="tabpanel"
          class="subtab-panel"
          :aria-labelledby="`reports-subtab-${activeTab}`"
          :tabindex="filteredItems.length === 0 ? 0 : undefined"
        >
          <div v-if="filteredItems.length === 0" class="list-empty-state">
            <span class="empty-icon" aria-hidden="true">
              <PanelIcon
                :name="hasActiveReportFilters ? 'search' : activeTab === 'pendentes' ? 'check-circle' : 'inbox'"
                :size="22"
              />
            </span>
            <template v-if="hasActiveReportFilters">
              <p class="empty-title">Nenhuma ocorrência encontrada para os filtros selecionados</p>
              <p class="empty-desc">Altere ou limpe a busca e os filtros acima para ver outros reportes.</p>
            </template>
            <template v-else-if="activeTab === 'pendentes'">
              <p class="empty-title">Nenhuma ocorrência pendente</p>
              <p class="empty-desc">Todos os reportes enviados já foram analisados.</p>
            </template>
            <template v-else>
              <p class="empty-title">Nenhuma ocorrência revisada ainda</p>
              <p class="empty-desc">As ocorrências que você analisar aparecerão neste histórico.</p>
            </template>
          </div>

          <ul v-else class="report-list">
            <li
              v-for="item in filteredItems"
              :key="item.ocorrenciaId"
              class="report-list-item"
            >
              <button
                type="button"
                class="report-item-btn"
                :class="{ 'is-selected': selectedItem?.ocorrenciaId === item.ocorrenciaId }"
                :aria-current="selectedItem?.ocorrenciaId === item.ocorrenciaId ? 'true' : undefined"
                :data-item-id="item.ocorrenciaId"
                @click="selectIncident(item, { openDetail: true })"
              >
                <div class="report-item-top">
                  <span
                    class="natureza-pill"
                    :class="getPanelCategoryMeta(item.natureza).pillClass"
                  >
                    <PanelIcon :name="getPanelCategoryMeta(item.natureza).icon" :size="13" />
                    {{ getPanelCategoryMeta(item.natureza).label }}
                  </span>

                  <span v-if="item.total_reports > 1" class="repeat-report-badge tabular-nums">
                    <PanelIcon name="arrows-swap" :size="12" />
                    Reportada {{ item.total_reports }} vezes
                  </span>

                  <span v-if="item.possivel_duplicidade" class="duplicity-panel-badge">
                    <PanelIcon name="alert-triangle" :size="12" />
                    {{ item.rotulo_duplicidade || 'Possível duplicidade' }}
                  </span>

                  <span
                    v-if="item.em_revisao_denuncia && !item.revisada"
                    class="map-visibility-badge is-map-review"
                  >
                    <PanelIcon name="flag" :size="12" />
                    Em revisão de reporte
                  </span>
                </div>

                <div class="report-item-location">
                  {{ formatShortLocation(item) }}
                </div>

                <p class="report-item-reason">
                  “{{ item.motivo_report || item.motivo_denuncia || 'Motivo não especificado' }}”
                </p>

                <div class="report-item-footer">
                  <span class="report-item-date">
                    {{ formatDateTime(item.ultima_data_report || item.data_report) }}
                  </span>

                  <span
                    v-if="item.revisada"
                    class="verdict-mini-badge"
                    :class="`verdict-${getVerdictInfo(item.resultado_revisao).tone}`"
                  >
                    <PanelIcon :name="getVerdictInfo(item.resultado_revisao).icon" :size="12" />
                    {{ getVerdictInfo(item.resultado_revisao).shortLabel }}
                  </span>
                  <span v-else class="verdict-mini-badge verdict-pendente">
                    <PanelIcon name="clock" :size="12" />
                    Pendente
                  </span>
                </div>
              </button>
            </li>
          </ul>
        </div>
      </section>

      <!-- COLUNA DIREITA: Detalhes da Ocorrência + Foto + Ações de Validação -->
      <section class="detail-column" aria-labelledby="reports-detail-heading">
        <button
          type="button"
          class="btn-mobile-back-list"
          @click="backToList"
        >
          <PanelIcon name="arrow-left" :size="16" />
          <span>Voltar à lista</span>
        </button>

        <div v-if="!selectedItem" class="detail-empty-state">
          <span class="empty-icon" aria-hidden="true">
            <PanelIcon name="file-text" :size="22" />
          </span>
          <h3 id="reports-detail-heading" ref="detailHeadingRef" tabindex="-1" class="empty-title">
            Selecione uma ocorrência na lista
          </h3>
          <p class="empty-desc">
            Escolha um item da lista para ver a foto, os motivos do reporte e decidir.
          </p>
        </div>

        <div v-else class="detail-card">
          <!-- Aviso de atualização concorrente durante edição (F21) -->
          <div v-if="isSelectedItemStale" class="concurrent-update-banner" role="status">
            <span>{{ staleNoticeMessage }}</span>
            <button type="button" class="btn-cancel-edit" @click="dismissStaleAndSync">
              <PanelIcon name="refresh" :size="14" />
              <span>Atualizar visualização</span>
            </button>
          </div>

          <!-- Cabeçalho de Status da Ocorrência Selecionada -->
          <div class="detail-header">
            <div class="detail-header-main">
              <h3 id="reports-detail-heading" ref="detailHeadingRef" tabindex="-1" class="detail-title">
                {{ formatShortLocation(selectedItem) }}
              </h3>
              <div class="detail-header-badges">
                <span
                  class="natureza-pill"
                  :class="getPanelCategoryMeta(selectedItem.natureza).pillClass"
                >
                  <PanelIcon :name="getPanelCategoryMeta(selectedItem.natureza).icon" :size="13" />
                  {{ getPanelCategoryMeta(selectedItem.natureza).label }}
                </span>

                <span
                  v-if="selectedItem.total_reports > 1"
                  class="repeat-report-badge repeat-badge-lg tabular-nums"
                >
                  <PanelIcon name="arrows-swap" :size="13" />
                  Reportada {{ selectedItem.total_reports }} vezes
                </span>

                <span
                  v-if="selectedItem.possivel_duplicidade"
                  class="duplicity-panel-badge repeat-badge-lg"
                >
                  <PanelIcon name="alert-triangle" :size="13" />
                  {{ selectedItem.rotulo_duplicidade || 'Possível duplicidade' }}
                </span>

                <span class="map-visibility-badge" :class="getMapStatus(selectedItem).cls">
                  <PanelIcon :name="getMapStatus(selectedItem).icon" :size="13" />
                  {{ getMapStatus(selectedItem).label }}
                </span>
              </div>
            </div>

            <CopyCodeButton
              :code="selectedItem.ocorrenciaId"
              label="Copiar código"
              subject="da ocorrência"
            />
          </div>

          <p v-if="selectedItem.possivel_duplicidade" class="duplicity-explainer">
            <PanelIcon name="alert-triangle" :size="16" />
            <span>
              O sistema identificou automaticamente que esta ocorrência pode ser do mesmo veículo ou problema de outra registrada recentemente a até 10 metros. Compare as fotos lado a lado antes de decidir.
            </span>
          </p>

          <!-- Foto + Resumo de contexto + Painel de Decisão -->
          <div class="detail-content-split">
            <!-- Bloco da Foto (comparativo 2 colunas em possível duplicidade — F14) -->
            <div class="detail-photo-box">
              <div
                v-if="isShowingDuplicityComparison"
                class="duplicity-photo-compare-grid"
              >
                <div class="duplicity-photo-compare-col">
                  <div class="duplicity-compare-label-row">
                    <span class="duplicity-compare-label">1ª ocorrência (original)</span>
                    <CopyCodeButton
                      v-if="selectedItem.duplicidade_de_id"
                      :code="selectedItem.duplicidade_de_id"
                      label="Copiar original"
                      subject="da 1ª ocorrência original"
                    />
                  </div>
                  <div class="photo-wrapper">
                    <button
                      type="button"
                      class="photo-img-button"
                      :aria-label="`Ampliar foto ${adminOrigDuplicityPhotoIndex + 1} de ${Math.max(1, selectedItemOrigDuplicityPhotosList.length)} da 1ª ocorrência original em ${formatShortLocation(selectedItem)}`"
                      @click="openDuplicityGallery('orig')"
                    >
                      <img
                        :src="currentAdminOrigDuplicityPhotoUrl"
                        :alt="`1ª ocorrência (original) em ${formatShortLocation(selectedItem)}`"
                        class="detail-photo-img"
                      />
                    </button>
                    <button
                      v-if="selectedItemOrigDuplicityPhotosList.length > 1"
                      type="button"
                      class="btn-switch-photo-corner tabular-nums"
                      :aria-label="`Trocar foto da original (mostrando ${adminOrigDuplicityPhotoIndex + 1} de ${selectedItemOrigDuplicityPhotosList.length})`"
                      @click="toggleAdminOrigDuplicityPhoto"
                    >
                      <PanelIcon name="camera" :size="13" />
                      <span aria-hidden="true">{{ adminOrigDuplicityPhotoIndex + 1 }}/{{ selectedItemOrigDuplicityPhotosList.length }}</span>
                      <PanelIcon name="arrows-swap" :size="12" />
                    </button>
                    <button
                      type="button"
                      class="btn-expand-photo"
                      @click="openDuplicityGallery('orig')"
                    >
                      <PanelIcon name="zoom-in" :size="15" />
                      <span>Ampliar 1ª ocorrência</span>
                    </button>
                  </div>
                </div>

                <div class="duplicity-photo-compare-col">
                  <div class="duplicity-compare-label-row">
                    <span class="duplicity-compare-label is-second-photo">2ª ocorrência (possível duplicidade)</span>
                  </div>
                  <div v-if="currentAdminSelectedPhotoUrl" class="photo-wrapper">
                    <button
                      type="button"
                      class="photo-img-button"
                      :aria-label="`Ampliar foto ${adminSelectedPhotoIndex + 1} de ${Math.max(1, selectedItemPhotosList.length)} da 2ª ocorrência em ${formatShortLocation(selectedItem)}`"
                      @click="openDuplicityGallery('current')"
                    >
                      <img
                        :src="currentAdminSelectedPhotoUrl"
                        :alt="`2ª ocorrência (possível duplicidade) em ${formatShortLocation(selectedItem)}`"
                        class="detail-photo-img"
                      />
                    </button>
                    <button
                      v-if="selectedItemPhotosList.length > 1"
                      type="button"
                      class="btn-switch-photo-corner tabular-nums"
                      :aria-label="`Trocar foto da 2ª ocorrência (mostrando ${adminSelectedPhotoIndex + 1} de ${selectedItemPhotosList.length})`"
                      @click="toggleAdminSelectedPhoto"
                    >
                      <PanelIcon name="camera" :size="13" />
                      <span aria-hidden="true">{{ adminSelectedPhotoIndex + 1 }}/{{ selectedItemPhotosList.length }}</span>
                      <PanelIcon name="arrows-swap" :size="12" />
                    </button>
                    <div class="photo-wrapper-actions">
                      <button
                        type="button"
                        class="btn-expand-photo"
                        @click="openDuplicityGallery('current')"
                      >
                        <PanelIcon name="zoom-in" :size="15" />
                        <span>Ampliar 2ª ocorrência</span>
                      </button>
                      <button
                        v-if="userProfile?.role === 'admin'"
                        id="reports-edit-photo-btn"
                        type="button"
                        class="btn-expand-photo is-photo-blur-edit"
                        @click="openPhotoBlurEditor"
                      >
                        <PanelIcon name="shield" :size="15" />
                        <span>Editar desfoque</span>
                      </button>
                    </div>
                  </div>
                  <div v-else class="photo-missing">
                    <PanelIcon name="image" :size="18" />
                    <span>Sem foto disponível</span>
                  </div>
                </div>
              </div>

              <div v-else-if="currentAdminSelectedPhotoUrl" class="photo-wrapper">
                <button
                  type="button"
                  class="photo-img-button"
                  :aria-label="`Ampliar foto ${adminSelectedPhotoIndex + 1} de ${Math.max(1, selectedItemPhotosList.length)} da ocorrência reportada em ${formatShortLocation(selectedItem)}`"
                  @click="openSelectedGallery"
                >
                  <img
                    :src="currentAdminSelectedPhotoUrl"
                    :alt="`Foto da ocorrência reportada em ${formatShortLocation(selectedItem)}`"
                    class="detail-photo-img"
                  />
                </button>
                <button
                  v-if="selectedItemPhotosList.length > 1"
                  type="button"
                  class="btn-switch-photo-corner tabular-nums"
                  :aria-label="`Trocar foto (mostrando ${adminSelectedPhotoIndex + 1} de ${selectedItemPhotosList.length})`"
                  @click="toggleAdminSelectedPhoto"
                >
                  <PanelIcon name="camera" :size="13" />
                  <span aria-hidden="true">Foto {{ adminSelectedPhotoIndex + 1 }}/{{ selectedItemPhotosList.length }}</span>
                  <PanelIcon name="arrows-swap" :size="12" />
                </button>
                <div class="photo-wrapper-actions">
                  <button
                    type="button"
                    class="btn-expand-photo"
                    @click="openSelectedGallery"
                  >
                    <PanelIcon name="zoom-in" :size="15" />
                    <span>Ampliar foto</span>
                  </button>
                  <button
                    v-if="userProfile?.role === 'admin'"
                    id="reports-edit-photo-btn"
                    type="button"
                    class="btn-expand-photo is-photo-blur-edit"
                    @click="openPhotoBlurEditor"
                  >
                    <PanelIcon name="shield" :size="15" />
                    <span>Editar desfoque</span>
                  </button>
                </div>
              </div>
              <div v-else class="photo-missing">
                <PanelIcon name="image" :size="18" />
                <span>Sem foto disponível</span>
              </div>
              <p v-if="photoEditSuccess" class="address-feedback is-success photo-edit-feedback" role="status">
                <PanelIcon name="check-circle" :size="15" />
                <span>{{ photoEditSuccess }}</span>
              </p>
            </div>

            <!-- Resumo compacto de contexto antes da decisão (F31) -->
            <dl class="detail-quick-summary" aria-label="Resumo rápido da ocorrência">
              <div class="detail-quick-summary-item">
                <dt>Registrada em</dt>
                <dd class="tabular-nums">{{ formatDateTime(selectedItem.data) }}</dd>
              </div>
              <div class="detail-quick-summary-item">
                <dt>Endereço</dt>
                <dd>{{ formatShortLocation(selectedItem) }}</dd>
              </div>
              <div
                v-if="selectedItem.natureza === 'urbana' || selectedItem.descricao"
                class="detail-quick-summary-item is-full"
              >
                <dt>Descrição da ocorrência</dt>
                <dd>{{ selectedItem.descricao || 'Não informada' }}</dd>
              </div>
              <div v-if="hasCoords(selectedItem) || !isEditingAddress || !isEditingType" class="detail-quick-summary-actions">
                <button
                  v-if="hasCoords(selectedItem)"
                  type="button"
                  class="btn-open-multei-map"
                  @click="openMulteiLocationModalFor(selectedItem)"
                >
                  <PanelIcon name="map" :size="15" />
                  <span>Abrir local no mapa</span>
                </button>
                <button
                  v-if="!isEditingAddress"
                  type="button"
                  class="btn-open-multei-map"
                  @click="startAddressEdit"
                >
                  <PanelIcon name="edit" :size="15" />
                  <span>Corrigir endereço</span>
                </button>
                <button
                  v-if="!isEditingType"
                  type="button"
                  class="btn-open-multei-map"
                  @click="startTypeEdit"
                >
                  <PanelIcon name="edit" :size="15" />
                  <span>Corrigir tipo</span>
                </button>
              </div>
            </dl>

            <!-- Bloco de Motivos Reportados & Decisão -->
            <div class="detail-moderation-box">
              <!-- Histórico de Solicitações de Revisão -->
              <div class="reports-history-box">
                <div class="history-box-header">
                  <h4 class="box-section-title">{{ historyTitle }}</h4>
                  <span v-if="selectedItem.outras_revisoes_solicitadas" class="multi-review-tag">
                    Outras revisões solicitadas
                  </span>
                </div>

                <ol class="history-timeline">
                  <li
                    v-for="(entry, idx) in selectedItem.historico_reports || []"
                    :key="`${idx}-${entry.data}`"
                    class="history-entry"
                  >
                    <div class="history-entry-meta">
                      <span class="history-step-num">{{ getHistoryStepLabel(entry, idx) }}</span>
                      <span class="history-step-date tabular-nums">{{ formatDateTime(entry.data) }}</span>
                      <span v-if="entry.apos_revisao" class="history-after-review-tag">
                        Após decisão anterior
                      </span>
                    </div>
                    <p class="history-entry-reason">“{{ entry.motivo }}”</p>
                  </li>

                  <li
                    v-if="selectedItem.revisada && !recentlyDecidedMatches"
                    class="history-entry is-decision-entry"
                    :class="`is-tone-${getVerdictInfo(selectedItem.resultado_revisao).tone}`"
                  >
                    <div class="history-entry-meta">
                      <span class="history-step-num">Última decisão registrada</span>
                      <span v-if="selectedItem.data_revisao" class="history-step-date tabular-nums">
                        {{ formatDateTime(selectedItem.data_revisao) }}
                      </span>
                    </div>
                    <p class="history-entry-reason is-with-icon">
                      <PanelIcon :name="getVerdictInfo(selectedItem.resultado_revisao).icon" :size="15" />
                      <span>{{ getVerdictInfo(selectedItem.resultado_revisao).label }}</span>
                    </p>
                  </li>
                </ol>

                <div v-if="isAddressReport" class="address-report-hint">
                  <p>
                    <PanelIcon name="map-pin" :size="15" />
                    <span>
                      <strong>Reporte de endereço incorreto.</strong>
                      Confira o local pelo mapa e corrija o endereço em “Dados da ocorrência”.
                      <template v-if="!selectedItem.revisada">
                        Depois, para encerrar, escolha “Manter no mapa e mostrar a foto”.
                      </template>
                    </span>
                  </p>
                  <button
                    v-if="!isEditingAddress"
                    type="button"
                    class="btn-edit-address"
                    @click="startAddressEdit"
                  >
                    <PanelIcon name="edit" :size="14" />
                    <span>Corrigir endereço agora</span>
                  </button>
                </div>

                <div
                  v-if="isPrivacyBlurReport && currentAdminSelectedPhotoUrl && userProfile?.role === 'admin'"
                  class="address-report-hint"
                >
                  <p>
                    <PanelIcon name="shield-alert" :size="15" />
                    <span>
                      <strong>Reporte de falha no desfoque (LGPD).</strong>
                      Aplique o desfoque manual na foto para ocultar rostos ou placas expostos e substituir a imagem.
                      <template v-if="!selectedItem.revisada">
                        Depois, para encerrar, escolha “Manter no mapa e mostrar a foto”.
                      </template>
                    </span>
                  </p>
                  <button
                    type="button"
                    class="btn-edit-address"
                    @click="openPhotoBlurEditor"
                  >
                    <PanelIcon name="shield" :size="14" />
                    <span>Editar desfoque agora</span>
                  </button>
                </div>
              </div>

              <!-- Banner consolidado da decisão atual (F32) -->
              <div
                v-if="selectedItem.revisada"
                ref="resultBannerRef"
                tabindex="-1"
                class="reviewed-status-banner"
                :class="`banner-${getVerdictInfo(selectedItem.resultado_revisao).tone}`"
                :role="recentlyDecidedMatches ? 'status' : undefined"
              >
                <div class="banner-title">
                  <PanelIcon :name="getVerdictInfo(selectedItem.resultado_revisao).icon" :size="17" />
                  <span>{{ getReviewedBannerTitle(selectedItem.resultado_revisao) }}</span>
                </div>
                <div v-if="selectedItem.data_revisao" class="banner-meta">
                  Decidida em {{ formatDateTime(selectedItem.data_revisao) }}
                  <span v-if="selectedItem.revisado_por"> por {{ selectedItem.revisado_por }}</span>
                </div>
                <p class="banner-obs">
                  <strong>Nota interna:</strong>
                  {{ selectedItem.observacao_admin || 'nenhuma nota registrada.' }}
                </p>
              </div>

              <div v-if="selectedItem.revisada && hasNextPending" class="next-pending-row">
                <button type="button" class="btn-next-pending" @click="goToNextPending">
                  <span>Próximo pendente</span>
                  <PanelIcon name="arrow-right" :size="15" />
                </button>
                <span class="next-pending-count tabular-nums">{{ nextPendingCountLabel }}</span>
              </div>
              <p
                v-else-if="selectedItem.revisada && recentlyDecidedMatches"
                class="next-pending-count"
              >
                Não há mais ocorrências pendentes.
              </p>

              <!-- Se já revisada, colapsa "Alterar a decisão" sob disclosure acessível (F32) -->
              <div v-if="selectedItem.revisada" class="redecide-disclosure">
                <button
                  type="button"
                  class="btn-toggle-redecide"
                  :aria-expanded="isRedeciding ? 'true' : 'false'"
                  aria-controls="reports-redecide-panel"
                  @click="isRedeciding = !isRedeciding"
                >
                  <PanelIcon name="edit" :size="15" />
                  <span>{{ isRedeciding ? 'Ocultar alteração de decisão' : 'Alterar a decisão' }}</span>
                  <PanelIcon name="chevron-down" :size="15" :class="{ 'is-rotated': isRedeciding }" />
                </button>

                <div
                  v-if="isRedeciding"
                  id="reports-redecide-panel"
                  class="redecide-disclosure-panel"
                >
                  <div class="admin-note-field">
                    <label for="admin-obs-input" class="field-label">
                      Nota interna (opcional)
                    </label>
                    <textarea
                      id="admin-obs-input"
                      v-model="adminNote"
                      :maxlength="NOTE_MAX"
                      rows="3"
                      placeholder="Ex.: foto nítida mostrando o veículo sobre a faixa de pedestres..."
                      class="field-input note-textarea"
                      aria-describedby="admin-obs-hint admin-obs-counter"
                      :disabled="isSubmittingDecision"
                    ></textarea>
                    <div class="note-field-footer">
                      <span id="admin-obs-hint" class="note-hint">Visível só para a equipe e registrada no histórico.</span>
                      <span id="admin-obs-counter" class="note-counter tabular-nums">{{ adminNote.length }}/{{ NOTE_MAX }} caracteres</span>
                    </div>
                  </div>

                  <p v-if="decisionError" class="login-error-alert" role="alert">
                    {{ decisionError }}
                  </p>

                  <div
                    v-if="pendingConfirm"
                    class="confirm-inline"
                    role="group"
                    aria-labelledby="reports-confirm-title"
                    aria-describedby="reports-confirm-summary"
                    @keydown.esc.prevent="cancelConfirm"
                  >
                    <p id="reports-confirm-title" class="confirm-inline-title">
                      <PanelIcon name="alert-triangle" :size="17" />
                      <span>{{ pendingConfirm.title }}</span>
                    </p>
                    <p id="reports-confirm-summary" class="confirm-inline-summary">{{ pendingConfirm.summary }}</p>
                    <p v-if="pendingConfirm.lgpdWarning" class="confirm-inline-lgpd">
                      <PanelIcon name="shield-alert" :size="15" />
                      <span>{{ pendingConfirm.lgpdWarning }}</span>
                    </p>
                    <p v-if="adminNote.trim()" class="confirm-inline-summary">
                      <strong>Nota interna:</strong> {{ adminNote.trim() }}
                    </p>
                    <p class="confirm-inline-hint">
                      Se precisar, você poderá reativar a ocorrência depois na lista “Revisadas”<template v-if="pendingConfirm.lgpdWarning"> (mas os e-mails de aviso excluídos não são restaurados)</template>.
                    </p>
                    <div class="confirm-inline-actions">
                      <button
                        ref="confirmCancelBtnRef"
                        type="button"
                        class="btn-confirm-cancel"
                        :disabled="isSubmittingDecision"
                        @click="cancelConfirm"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        class="btn-confirm-destructive"
                        :disabled="isSubmittingDecision"
                        @click="confirmPendingDecision"
                      >
                        {{ isSubmittingDecision ? 'Salvando...' : 'Confirmar remoção' }}
                      </button>
                    </div>
                  </div>

                  <div
                    v-else-if="isDuplicityReviewItem(selectedItem)"
                    class="decision-actions-stack"
                  >
                    <div class="decision-option">
                      <button
                        type="button"
                        class="btn-action btn-action-positive"
                        :disabled="isSubmittingDecision"
                        aria-describedby="reports-dup-keep-desc"
                        @click="handleReviewDecision('nao_duplicidade')"
                      >
                        Não é duplicidade — manter e contar
                      </button>
                      <p id="reports-dup-keep-desc" class="decision-option-desc">A ocorrência continua no mapa e passa a contar nas estatísticas.</p>
                    </div>

                    <div class="decision-option">
                      <button
                        type="button"
                        class="btn-action btn-action-neutral"
                        :disabled="isSubmittingDecision"
                        aria-describedby="reports-dup-undefined-desc"
                        @click="handleReviewDecision('indefinido')"
                      >
                        Indefinido — manter agrupada
                      </button>
                      <p id="reports-dup-undefined-desc" class="decision-option-desc">Continua no mapa agrupada com a original, sem contar nas estatísticas.</p>
                    </div>

                    <div class="decision-option">
                      <button
                        type="button"
                        class="btn-action btn-action-destructive"
                        :disabled="isSubmittingDecision"
                        aria-describedby="reports-dup-remove-desc"
                        @click="requestDuplicityRemoval"
                      >
                        É duplicidade — remover do mapa
                      </button>
                      <p id="reports-dup-remove-desc" class="decision-option-desc">A ocorrência sai do mapa público. Pede confirmação antes de salvar.</p>
                    </div>
                  </div>

                  <div v-else class="decision-actions-stack">
                    <div class="decision-option">
                      <button
                        type="button"
                        class="btn-action btn-action-positive"
                        :disabled="isSubmittingDecision"
                        aria-describedby="reports-keep-desc"
                        @click="handleReviewDecision('improcedente')"
                      >
                        Manter no mapa e mostrar a foto
                      </button>
                      <p id="reports-keep-desc" class="decision-option-desc">O reporte não procede: a ocorrência continua no mapa e a foto volta a aparecer para o público.</p>
                    </div>

                    <fieldset
                      class="removal-group"
                      :disabled="isSubmittingDecision"
                      :aria-describedby="motiveError ? 'reports-removal-hint reports-motive-error' : 'reports-removal-hint'"
                    >
                      <legend class="removal-legend">
                        <PanelIcon name="ban" :size="15" />
                        <span>Remover do mapa</span>
                      </legend>
                      <p id="reports-removal-hint" class="removal-hint">
                        A ocorrência deixa de aparecer no mapa público. Escolha o motivo (obrigatório):
                      </p>
                      <label class="removal-option">
                        <input
                          id="reports-motive-procedente"
                          v-model="removalMotive"
                          type="radio"
                          name="reports-removal-motive"
                          value="procedente"
                        />
                        <span><strong>Procedente:</strong> a ocorrência tem problema</span>
                      </label>
                      <label class="removal-option">
                        <input
                          v-model="removalMotive"
                          type="radio"
                          name="reports-removal-motive"
                          value="duplicidade"
                        />
                        <span><strong>É duplicidade</strong> de outra ocorrência já registrada</span>
                      </label>
                      <p v-if="motiveError" id="reports-motive-error" class="motive-error" role="alert">
                        {{ motiveError }}
                      </p>
                      <div class="decision-option">
                        <button
                          type="button"
                          class="btn-action btn-action-destructive btn-removal-submit"
                          aria-describedby="reports-remove-desc"
                          @click="requestRemoval"
                        >
                          Remover do mapa
                        </button>
                        <p id="reports-remove-desc" class="decision-option-desc">Pede confirmação antes de salvar.</p>
                      </div>
                    </fieldset>
                  </div>
                </div>
              </div>

              <!-- Fluxo aberto quando ainda está pendente -->
              <template v-else>
                <h4 class="box-section-title">Sua decisão</h4>

                <div class="admin-note-field">
                  <label for="admin-obs-input" class="field-label">
                    Nota interna (opcional)
                  </label>
                  <textarea
                    id="admin-obs-input"
                    v-model="adminNote"
                    :maxlength="NOTE_MAX"
                    rows="3"
                    placeholder="Ex.: foto nítida mostrando o veículo sobre a faixa de pedestres..."
                    class="field-input note-textarea"
                    aria-describedby="admin-obs-hint admin-obs-counter"
                    :disabled="isSubmittingDecision"
                  ></textarea>
                  <div class="note-field-footer">
                    <span id="admin-obs-hint" class="note-hint">Visível só para a equipe e registrada no histórico.</span>
                    <span id="admin-obs-counter" class="note-counter tabular-nums">{{ adminNote.length }}/{{ NOTE_MAX }} caracteres</span>
                  </div>
                </div>

                <p v-if="decisionError" class="login-error-alert" role="alert">
                  {{ decisionError }}
                </p>

                <div
                  v-if="pendingConfirm"
                  class="confirm-inline"
                  role="group"
                  aria-labelledby="reports-confirm-title"
                  aria-describedby="reports-confirm-summary"
                  @keydown.esc.prevent="cancelConfirm"
                >
                  <p id="reports-confirm-title" class="confirm-inline-title">
                    <PanelIcon name="alert-triangle" :size="17" />
                    <span>{{ pendingConfirm.title }}</span>
                  </p>
                  <p id="reports-confirm-summary" class="confirm-inline-summary">{{ pendingConfirm.summary }}</p>
                  <p v-if="pendingConfirm.lgpdWarning" class="confirm-inline-lgpd">
                    <PanelIcon name="shield-alert" :size="15" />
                    <span>{{ pendingConfirm.lgpdWarning }}</span>
                  </p>
                  <p v-if="adminNote.trim()" class="confirm-inline-summary">
                    <strong>Nota interna:</strong> {{ adminNote.trim() }}
                  </p>
                  <p class="confirm-inline-hint">
                    Se precisar, você poderá reativar a ocorrência depois na lista “Revisadas”<template v-if="pendingConfirm.lgpdWarning"> (mas os e-mails de aviso excluídos não são restaurados)</template>.
                  </p>
                  <div class="confirm-inline-actions">
                    <button
                      ref="confirmCancelBtnRef"
                      type="button"
                      class="btn-confirm-cancel"
                      :disabled="isSubmittingDecision"
                      @click="cancelConfirm"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      class="btn-confirm-destructive"
                      :disabled="isSubmittingDecision"
                      @click="confirmPendingDecision"
                    >
                      {{ isSubmittingDecision ? 'Salvando...' : 'Confirmar remoção' }}
                    </button>
                  </div>
                </div>

                <div
                  v-else-if="isDuplicityReviewItem(selectedItem)"
                  class="decision-actions-stack"
                >
                  <div class="decision-option">
                    <button
                      type="button"
                      class="btn-action btn-action-positive"
                      :disabled="isSubmittingDecision"
                      aria-describedby="reports-dup-keep-desc"
                      @click="handleReviewDecision('nao_duplicidade')"
                    >
                      Não é duplicidade — manter e contar
                    </button>
                    <p id="reports-dup-keep-desc" class="decision-option-desc">A ocorrência continua no mapa e passa a contar nas estatísticas.</p>
                  </div>

                  <div class="decision-option">
                    <button
                      type="button"
                      class="btn-action btn-action-neutral"
                      :disabled="isSubmittingDecision"
                      aria-describedby="reports-dup-undefined-desc"
                      @click="handleReviewDecision('indefinido')"
                    >
                      Indefinido — manter agrupada
                    </button>
                    <p id="reports-dup-undefined-desc" class="decision-option-desc">Continua no mapa agrupada com a original, sem contar nas estatísticas.</p>
                  </div>

                  <div class="decision-option">
                    <button
                      type="button"
                      class="btn-action btn-action-destructive"
                      :disabled="isSubmittingDecision"
                      aria-describedby="reports-dup-remove-desc"
                      @click="requestDuplicityRemoval"
                    >
                      É duplicidade — remover do mapa
                    </button>
                    <p id="reports-dup-remove-desc" class="decision-option-desc">A ocorrência sai do mapa público. Pede confirmação antes de salvar.</p>
                  </div>
                </div>

                <div v-else class="decision-actions-stack">
                  <div class="decision-option">
                    <button
                      type="button"
                      class="btn-action btn-action-positive"
                      :disabled="isSubmittingDecision"
                      aria-describedby="reports-keep-desc"
                      @click="handleReviewDecision('improcedente')"
                    >
                      Manter no mapa e mostrar a foto
                    </button>
                    <p id="reports-keep-desc" class="decision-option-desc">O reporte não procede: a ocorrência continua no mapa e a foto volta a aparecer para o público.</p>
                  </div>

                  <fieldset
                    class="removal-group"
                    :disabled="isSubmittingDecision"
                    :aria-describedby="motiveError ? 'reports-removal-hint reports-motive-error' : 'reports-removal-hint'"
                  >
                    <legend class="removal-legend">
                      <PanelIcon name="ban" :size="15" />
                      <span>Remover do mapa</span>
                    </legend>
                    <p id="reports-removal-hint" class="removal-hint">
                      A ocorrência deixa de aparecer no mapa público. Escolha o motivo (obrigatório):
                    </p>
                    <label class="removal-option">
                      <input
                        id="reports-motive-procedente"
                        v-model="removalMotive"
                        type="radio"
                        name="reports-removal-motive"
                        value="procedente"
                      />
                      <span><strong>Procedente:</strong> a ocorrência tem problema</span>
                    </label>
                    <label class="removal-option">
                      <input
                        v-model="removalMotive"
                        type="radio"
                        name="reports-removal-motive"
                        value="duplicidade"
                      />
                      <span><strong>É duplicidade</strong> de outra ocorrência já registrada</span>
                    </label>
                    <p v-if="motiveError" id="reports-motive-error" class="motive-error" role="alert">
                      {{ motiveError }}
                    </p>
                    <div class="decision-option">
                      <button
                        type="button"
                        class="btn-action btn-action-destructive btn-removal-submit"
                        aria-describedby="reports-remove-desc"
                        @click="requestRemoval"
                      >
                        Remover do mapa
                      </button>
                      <p id="reports-remove-desc" class="decision-option-desc">Pede confirmação antes de salvar.</p>
                    </div>
                  </fieldset>
                </div>
              </template>
            </div>
          </div>

          <!-- Dados Completos da Ocorrência -->
          <div class="detail-metadata-box">
            <h4 class="box-section-title">Dados da ocorrência</h4>
            <div class="metadata-grid">
              <div class="meta-item">
                <span class="meta-label">Data da ocorrência</span>
                <span class="meta-value">{{ formatDateTime(selectedItem.data) }}</span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Cidade / UF</span>
                <span class="meta-value">
                  {{ [selectedItem.cidade, selectedItem.estado].filter(Boolean).join(' / ') || 'Não informada' }}
                </span>
              </div>
              <div class="meta-item meta-item-full">
                <span class="meta-label">Logradouro / Bairro</span>
                <div class="meta-value address-value-row">
                  <span>
                    {{ [selectedItem.rua, selectedItem.bairro].filter(Boolean).join(' - ') || 'Não informado' }}
                  </span>
                  <button
                    v-if="!isEditingAddress"
                    id="reports-edit-address-btn"
                    type="button"
                    class="btn-edit-address btn-edit-address-inline"
                    @click="startAddressEdit"
                  >
                    <PanelIcon name="edit" :size="14" />
                    <span>Editar endereço</span>
                  </button>
                </div>
                <p v-if="addressSuccess" class="address-feedback is-success" role="status">
                  <PanelIcon name="check-circle" :size="15" />
                  <span>{{ addressSuccess }}</span>
                </p>
              </div>
              <div v-if="isEditingAddress" class="meta-item-full">
                <form
                  class="address-edit-form"
                  aria-labelledby="reports-address-form-title"
                  novalidate
                  @submit.prevent="saveAddress"
                  @keydown.esc.prevent="cancelAddressEdit"
                >
                  <p id="reports-address-form-title" class="address-form-title">Corrigir endereço</p>
                  <p class="address-form-hint">
                    Altera o endereço desta mesma ocorrência (não cria outro registro). A posição do pino no mapa não muda.
                  </p>
                  <div class="address-form-grid">
                    <div class="address-field address-field-full">
                      <label for="reports-address-rua" class="field-label">Rua / logradouro</label>
                      <input
                        id="reports-address-rua"
                        ref="addressFirstInputRef"
                        v-model="addressForm.rua"
                        type="text"
                        maxlength="160"
                        autocomplete="off"
                        class="field-input"
                      />
                    </div>
                    <div class="address-field">
                      <label for="reports-address-bairro" class="field-label">Bairro</label>
                      <input
                        id="reports-address-bairro"
                        v-model="addressForm.bairro"
                        type="text"
                        maxlength="120"
                        autocomplete="off"
                        class="field-input"
                      />
                    </div>
                    <div class="address-field">
                      <label for="reports-address-estado" class="field-label">
                        UF <span class="address-required">(obrigatório)</span>
                      </label>
                      <select
                        id="reports-address-estado"
                        v-model="addressForm.estado"
                        required
                        class="field-input filter-select"
                        :aria-invalid="addressError && !addressForm.estado ? 'true' : undefined"
                        :aria-describedby="addressError ? 'reports-address-error' : undefined"
                        @change="handleAddressEstadoChange"
                      >
                        <option value="">Escolha</option>
                        <option v-for="uf in BRAZIL_STATES" :key="uf" :value="uf">{{ uf }}</option>
                      </select>
                    </div>
                    <div class="address-field">
                      <label for="reports-address-cidade" class="field-label">
                        Cidade <span class="address-required">(obrigatório)</span>
                      </label>
                      <MulteiCitySearchField
                        v-model="addressForm.cidade"
                        :uf="addressForm.estado"
                        input-id="reports-address-cidade"
                        :allow-clear="true"
                      />
                    </div>
                  </div>
                  <p v-if="addressError" id="reports-address-error" class="address-feedback is-error" role="alert">
                    {{ addressError }}
                  </p>
                  <p v-if="geocodeInfo" class="address-feedback is-info" role="status">{{ geocodeInfo }}</p>
                  <div class="address-form-actions">
                    <button
                      v-if="hasCoords(selectedItem)"
                      type="button"
                      class="btn-address-secondary"
                      :disabled="isGeocodingAddress || isSavingAddress"
                      @click="fillAddressFromPin"
                    >
                      <PanelIcon name="map-pin" :size="15" />
                      <span>{{ isGeocodingAddress ? 'Buscando endereço...' : 'Preencher pela localização do pino' }}</span>
                    </button>
                    <span class="address-actions-spacer" aria-hidden="true"></span>
                    <button
                      type="button"
                      class="btn-address-secondary"
                      :disabled="isSavingAddress"
                      @click="cancelAddressEdit"
                    >
                      Cancelar
                    </button>
                    <button type="submit" class="btn-address-primary" :disabled="isSavingAddress">
                      {{ isSavingAddress ? 'Salvando...' : 'Salvar endereço' }}
                    </button>
                  </div>
                </form>
              </div>
              <div class="meta-item meta-item-full">
                <span class="meta-label">Tipo de ocorrência</span>
                <div class="meta-value address-value-row">
                  <span class="type-value-display">
                    <span
                      class="natureza-pill"
                      :class="getPanelCategoryMeta(selectedItem.natureza).pillClass"
                    >
                      <PanelIcon :name="getPanelCategoryMeta(selectedItem.natureza).icon" :size="13" />
                      {{ getPanelCategoryMeta(selectedItem.natureza).label }}
                    </span>
                    <span
                      v-if="selectedItem.natureza !== 'urbana' && selectedItem.verificacao"
                      class="type-verificacao-text"
                    >
                      · {{ formatPanelVerificacao(selectedItem.verificacao) }}
                    </span>
                  </span>
                  <button
                    v-if="!isEditingType"
                    id="reports-edit-type-btn"
                    type="button"
                    class="btn-edit-address btn-edit-address-inline"
                    @click="startTypeEdit"
                  >
                    <PanelIcon name="edit" :size="14" />
                    <span>Editar tipo</span>
                  </button>
                </div>
                <p v-if="typeSuccess" class="address-feedback is-success" role="status">
                  <PanelIcon name="check-circle" :size="15" />
                  <span>{{ typeSuccess }}</span>
                </p>
              </div>
              <div v-if="isEditingType" class="meta-item-full">
                <form
                  class="address-edit-form"
                  aria-labelledby="reports-type-form-title"
                  novalidate
                  @submit.prevent="saveType"
                  @keydown.esc.prevent="cancelTypeEdit"
                >
                  <p id="reports-type-form-title" class="address-form-title">Corrigir tipo de ocorrência</p>
                  <p class="address-form-hint">
                    Altera o tipo desta mesma ocorrência (não cria outro registro). Quando ativa no mapa, as estatísticas por categoria são ajustadas automaticamente.
                  </p>
                  <div class="type-form-grid">
                    <div class="address-field">
                      <label for="reports-type-natureza" class="field-label">
                        Tipo de ocorrência <span class="address-required">(obrigatório)</span>
                      </label>
                      <select
                        id="reports-type-natureza"
                        ref="typeFirstInputRef"
                        v-model="typeForm.natureza"
                        required
                        class="field-input filter-select"
                        :aria-invalid="typeError ? 'true' : undefined"
                        :aria-describedby="typeError ? 'reports-type-error' : undefined"
                        :disabled="isSavingType"
                        @change="handleTypeNaturezaChange"
                      >
                        <option v-for="opt in INCIDENT_NATUREZA_OPTIONS" :key="opt.value" :value="opt.value">
                          {{ opt.label }}
                        </option>
                      </select>
                    </div>
                    <div v-if="typeForm.natureza === 'infracao_veicular'" class="address-field">
                      <label for="reports-type-verificacao" class="field-label">
                        Tipo de infração <span class="address-required">(opcional)</span>
                      </label>
                      <select
                        id="reports-type-verificacao"
                        v-model="typeForm.verificacao"
                        class="field-input filter-select"
                        :disabled="isSavingType"
                      >
                        <option
                          v-for="opt in INCIDENT_VERIFICACAO_OPTIONS"
                          :key="opt.value || 'nao-especificado'"
                          :value="opt.value"
                        >
                          {{ opt.label }}
                        </option>
                      </select>
                    </div>
                  </div>
                  <p v-if="typeError" id="reports-type-error" class="address-feedback is-error" role="alert">
                    {{ typeError }}
                  </p>
                  <div class="address-form-actions">
                    <span class="address-actions-spacer" aria-hidden="true"></span>
                    <button
                      type="button"
                      class="btn-address-secondary"
                      :disabled="isSavingType"
                      @click="cancelTypeEdit"
                    >
                      Cancelar
                    </button>
                    <button type="submit" class="btn-address-primary" :disabled="isSavingType">
                      {{ isSavingType ? 'Salvando...' : 'Salvar tipo' }}
                    </button>
                  </div>
                </form>
              </div>
              <div class="meta-item meta-item-full">
                <span class="meta-label">Origem da foto e enquadramento</span>
                <span class="meta-value">
                  {{ formatPanelClassification(selectedItem.classificacao, selectedItem.verificacao) }}
                </span>
              </div>
              <div class="meta-item meta-item-full">
                <span class="meta-label">Localização</span>
                <div class="meta-value meta-coords-row">
                  <button
                    v-if="hasCoords(selectedItem)"
                    type="button"
                    class="btn-open-multei-map"
                    @click="openMulteiLocationModalFor(selectedItem)"
                  >
                    <PanelIcon name="map" :size="15" />
                    <span>Abrir local no Multei</span>
                  </button>
                  <details v-if="hasCoords(selectedItem)" class="coords-details">
                    <summary>Ver coordenadas</summary>
                    <span class="coords-value">{{ formatPanelCoords(selectedItem.latitude, selectedItem.longitude) }}</span>
                  </details>
                  <span v-else>Coordenadas não informadas</span>
                </div>
              </div>
              <div
                v-if="selectedItem.natureza === 'urbana' || selectedItem.descricao"
                class="meta-item meta-item-full"
              >
                <span class="meta-label">Descrição da ocorrência</span>
                <span class="meta-value">{{ selectedItem.descricao || 'Não informada' }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <PanelPhotoBlurEditorModal
      :open="isPhotoBlurEditorOpen"
      :ocorrencia-id="selectedItem?.ocorrenciaId || ''"
      :photo-url="photoBlurEditorTargetUrl"
      :photo-index="photoBlurEditorTargetIndex"
      :total-photos="selectedItemPhotosList.length"
      :location-label="selectedItem ? formatShortLocation(selectedItem) : ''"
      :is-saving="isSavingEditedPhoto"
      :save-error="photoEditError"
      @close="closePhotoBlurEditor"
      @save="handleSaveEditedPhoto"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { normalizeState } from '~/services/geoService';
import { discardResolutionAlerts } from '~/services/multeiResolutionAlerts';
import { BRAZIL_STATES, normalizeSearchText } from '~/services/ibgeService';
import {
  refreshCurrentMulteiPanelProfile,
  fetchReportedIncidentsForPanel,
  reviewReportedIncidentInFirebase,
  updateIncidentAddressInFirebase,
  updateIncidentTypeInFirebase,
  replaceIncidentPhotoInFirebase,
  normalizeVerificacao,
  isAddressOnlyReportReason,
  isPrivacyBlurReportReason,
  type ReportedIncidentPanelItem,
  type ReportReviewDecision,
  type IncidentNatureza,
  type IncidentVerificacao
} from '~/services/firebaseService';
import {
  useMulteiPanelShared,
  formatPanelDateTime as formatDateTime,
  formatPanelClassification,
  formatPanelVerificacao,
  formatPanelCoords,
  formatPanelUpdatedAt,
  getPanelCategoryMeta,
  hasPanelCoords,
  normalizePanelSearch,
  INCIDENT_NATUREZA_OPTIONS,
  INCIDENT_VERIFICACAO_OPTIONS,
  type PanelLightboxPhoto
} from '~/composables/useMulteiPanelShared';
import PanelIcon, { type PanelIconName } from './PanelIcon.vue';
import CopyCodeButton from './CopyCodeButton.vue';
import PanelPhotoBlurEditorModal from './PanelPhotoBlurEditorModal.vue';

const props = defineProps<{ active: boolean }>();

const emit = defineEmits<{
  (e: 'pending-count', count: number): void;
}>();

const route = useRoute();
const router = useRouter();

const {
  userProfile,
  announceSr,
  openPanelLightbox,
  openMulteiLocationModalFor,
  registerDirtyChecker
} = useMulteiPanelShared();

type SubTab = 'pendentes' | 'revisadas';
type RemovalMotive = '' | 'procedente' | 'duplicidade';
type DecisionTone = 'positive' | 'destructive' | 'neutral';
type SortMode = 'oldest' | 'most_reported' | 'newest';

const SUB_TABS: SubTab[] = ['pendentes', 'revisadas'];
const NOTE_MAX = 500;
const MOBILE_QUERY = '(max-width: 960px)';

const rootRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const detailHeadingRef = ref<HTMLElement | null>(null);
const resultBannerRef = ref<HTMLElement | null>(null);
const confirmCancelBtnRef = ref<HTMLButtonElement | null>(null);

const allReports = ref<ReportedIncidentPanelItem[]>([]);
const isLoadingReports = ref(false);
const reportsLoadError = ref('');
const activeTab = ref<SubTab>('pendentes');
const selectedItem = ref<ReportedIncidentPanelItem | null>(null);
const pendingDeepLinkItemId = ref('');

// Filtros e ordenação
const reportSearchQuery = ref('');
const reportFilterEstado = ref('');
const reportFilterCidade = ref('');
const reportFilterBairro = ref('');
const reportFilterNatureza = ref<'' | 'transito' | 'urbana'>('');
const reportFilterVerdict = ref<'' | ReportReviewDecision>('');
const reportSortBy = ref<SortMode>('oldest');

// F15: ao trocar UF, limpa a cidade em vez de forçar a capital
const handleReportEstadoFilterChange = () => {
  reportFilterCidade.value = '';
  reportFilterBairro.value = '';
};

const clearReportFilters = () => {
  reportSearchQuery.value = '';
  reportFilterEstado.value = '';
  reportFilterCidade.value = '';
  reportFilterBairro.value = '';
  reportFilterNatureza.value = '';
  reportFilterVerdict.value = '';
};

const hasActiveReportFilters = computed(() =>
  Boolean(
    reportSearchQuery.value.trim() ||
      reportFilterEstado.value ||
      reportFilterCidade.value.trim() ||
      reportFilterBairro.value.trim() ||
      reportFilterNatureza.value ||
      (activeTab.value === 'revisadas' && reportFilterVerdict.value)
  )
);

const availableReportBairros = computed(() => {
  const targetUf = reportFilterEstado.value.trim().toUpperCase();
  const targetCity = normalizeSearchText(reportFilterCidade.value);
  const set = new Set<string>();

  for (const item of allReports.value) {
    const itemUf = (normalizeState(item.estado || '') || item.estado || '').trim().toUpperCase();
    if (targetUf && itemUf !== targetUf) continue;
    if (targetCity && normalizeSearchText(item.cidade) !== targetCity) continue;
    const b = (item.bairro || '').trim();
    if (b) set.add(b);
  }

  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
});

// F21: rascunhos preservados por ocorrência + proteção contra atualização silenciosa
const noteDrafts = ref<Record<string, string>>({});
const adminNote = ref('');
let isHydratingNote = false;

const loadNoteForItem = (item?: ReportedIncidentPanelItem | null) => {
  isHydratingNote = true;
  if (!item) {
    adminNote.value = '';
  } else if (Object.prototype.hasOwnProperty.call(noteDrafts.value, item.ocorrenciaId)) {
    adminNote.value = noteDrafts.value[item.ocorrenciaId] ?? '';
  } else {
    adminNote.value = item.observacao_admin || '';
  }
  isHydratingNote = false;
};

watch(adminNote, (val) => {
  if (isHydratingNote) return;
  const item = selectedItem.value;
  if (!item) return;
  const saved = item.observacao_admin || '';
  if (val === saved) {
    if (Object.prototype.hasOwnProperty.call(noteDrafts.value, item.ocorrenciaId)) {
      const next = { ...noteDrafts.value };
      delete next[item.ocorrenciaId];
      noteDrafts.value = next;
    }
  } else {
    noteDrafts.value = { ...noteDrafts.value, [item.ocorrenciaId]: val };
  }
});

const clearNoteDraft = (ocorrenciaId?: string) => {
  if (!ocorrenciaId || !Object.prototype.hasOwnProperty.call(noteDrafts.value, ocorrenciaId)) return;
  const next = { ...noteDrafts.value };
  delete next[ocorrenciaId];
  noteDrafts.value = next;
};

const isSubmittingDecision = ref(false);
const decisionError = ref('');
const recentlyDecidedId = ref<string | null>(null);
const isRedeciding = ref(false);
const isSelectedItemStale = ref(false);
const staleNoticeMessage = ref('');

const recentlyDecidedMatches = computed(
  () => Boolean(selectedItem.value && recentlyDecidedId.value === selectedItem.value.ocorrenciaId)
);

const removalMotive = ref<RemovalMotive>('');
const motiveError = ref('');

watch(removalMotive, (val) => {
  if (val) motiveError.value = '';
});

interface PendingConfirm {
  decision: ReportReviewDecision;
  title: string;
  summary: string;
  lgpdWarning: string;
}
const pendingConfirm = ref<PendingConfirm | null>(null);
let confirmReturnFocusEl: HTMLElement | null = null;

// Correção de endereço
interface AddressFormState {
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;
}
const isEditingAddress = ref(false);
const isSavingAddress = ref(false);
const isGeocodingAddress = ref(false);
const addressError = ref('');
const addressSuccess = ref('');
const geocodeInfo = ref('');
const addressForm = ref<AddressFormState>({ rua: '', bairro: '', cidade: '', estado: '' });
const addressFirstInputRef = ref<HTMLInputElement | null>(null);

// Correção de tipo de ocorrência
interface TypeFormState {
  natureza: IncidentNatureza;
  verificacao: IncidentVerificacao;
}
const isEditingType = ref(false);
const isSavingType = ref(false);
const typeError = ref('');
const typeSuccess = ref('');
const typeForm = ref<TypeFormState>({ natureza: 'infracao_veicular', verificacao: '' });
const typeFirstInputRef = ref<HTMLSelectElement | null>(null);

// Edição manual de desfoque na foto (LGPD)
const isPhotoBlurEditorOpen = ref(false);
const isSavingEditedPhoto = ref(false);
const photoEditError = ref('');
const photoEditSuccess = ref('');
const photoBlurEditorTargetIndex = ref<0 | 1>(0);
const photoBlurEditorTargetUrl = ref('');

const hasDirtyEditsFor = (item?: ReportedIncidentPanelItem | null): boolean => {
  if (!item) return false;
  return Boolean(
    Object.prototype.hasOwnProperty.call(noteDrafts.value, item.ocorrenciaId) ||
      isEditingAddress.value ||
      isEditingType.value ||
      isPhotoBlurEditorOpen.value ||
      pendingConfirm.value
  );
};

const hasAnyDirtyState = computed(
  () =>
    Object.keys(noteDrafts.value).length > 0 ||
    isEditingAddress.value ||
    isEditingType.value ||
    isPhotoBlurEditorOpen.value ||
    Boolean(pendingConfirm.value)
);

const isAddressReport = computed(() => {
  const item = selectedItem.value;
  if (!item) return false;
  if (isAddressOnlyReportReason(item.motivo_report) || isAddressOnlyReportReason(item.motivo_denuncia)) return true;
  return (item.historico_reports || []).some((entry) => isAddressOnlyReportReason(entry?.motivo));
});

const isPrivacyBlurReport = computed(() => {
  const item = selectedItem.value;
  if (!item) return false;
  if (isPrivacyBlurReportReason(item.motivo_report) || isPrivacyBlurReportReason(item.motivo_denuncia)) return true;
  return (item.historico_reports || []).some((entry) => isPrivacyBlurReportReason(entry?.motivo));
});

const resetAddressEditState = () => {
  isEditingAddress.value = false;
  isSavingAddress.value = false;
  isGeocodingAddress.value = false;
  addressError.value = '';
  addressSuccess.value = '';
  geocodeInfo.value = '';
};

const handleAddressEstadoChange = () => {
  addressForm.value.cidade = '';
};

const getReviewerLabel = () =>
  userProfile.value?.nomeCompleto
    ? `${userProfile.value.nomeCompleto} (${userProfile.value.email})`
    : userProfile.value?.email || '';

const startAddressEdit = async () => {
  const item = selectedItem.value;
  if (!item) return;
  const uf = (normalizeState(item.estado || '') || item.estado || '').trim().toUpperCase();
  addressForm.value = {
    rua: item.rua || '',
    bairro: item.bairro || '',
    cidade: item.cidade || '',
    estado: (BRAZIL_STATES as readonly string[]).includes(uf) ? uf : ''
  };
  addressError.value = '';
  addressSuccess.value = '';
  geocodeInfo.value = '';
  isEditingAddress.value = true;
  await nextTick();
  addressFirstInputRef.value?.scrollIntoView({ block: 'nearest' });
  addressFirstInputRef.value?.focus();
};

const focusEditAddressButton = async () => {
  await nextTick();
  document.getElementById('reports-edit-address-btn')?.focus();
};

const cancelAddressEdit = () => {
  if (isSavingAddress.value) return;
  isEditingAddress.value = false;
  addressError.value = '';
  geocodeInfo.value = '';
  void focusEditAddressButton();
};

const fillAddressFromPin = async () => {
  const item = selectedItem.value;
  if (!item || !hasCoords(item) || isGeocodingAddress.value) return;
  isGeocodingAddress.value = true;
  addressError.value = '';
  geocodeInfo.value = '';
  try {
    const res = await $fetch<{ rua?: string; bairro?: string; cidade?: string; estado?: string; isBrazil?: boolean }>(
      '/api/geocode',
      { query: { lat: Number(item.latitude), lng: Number(item.longitude) } }
    );
    if (!res || res.isBrazil === false || (!res.cidade && !res.rua)) {
      addressError.value = 'Não foi possível encontrar o endereço pela localização. Preencha manualmente.';
      return;
    }
    const uf = (normalizeState(res.estado || '') || '').trim().toUpperCase();
    addressForm.value = {
      rua: res.rua || addressForm.value.rua,
      bairro: res.bairro || addressForm.value.bairro,
      cidade: res.cidade || addressForm.value.cidade,
      estado: (BRAZIL_STATES as readonly string[]).includes(uf) ? uf : addressForm.value.estado
    };
    geocodeInfo.value = 'Campos preenchidos pela localização do pino. Confira antes de salvar.';
    announceSr(geocodeInfo.value);
  } catch {
    addressError.value = 'Não foi possível buscar o endereço agora. Tente novamente ou preencha manualmente.';
  } finally {
    isGeocodingAddress.value = false;
  }
};

const saveAddress = async () => {
  const item = selectedItem.value;
  if (!item || isSavingAddress.value) return;
  addressError.value = '';
  geocodeInfo.value = '';
  if (!addressForm.value.estado) {
    addressError.value = 'Escolha o estado (UF).';
    return;
  }
  if (!addressForm.value.cidade.trim()) {
    addressError.value = 'Informe a cidade.';
    return;
  }
  isSavingAddress.value = true;
  try {
    const saved = await updateIncidentAddressInFirebase({
      item,
      address: { ...addressForm.value },
      editorLabel: getReviewerLabel()
    });
    const fields = {
      rua: saved.rua,
      bairro: saved.bairro,
      cidade: saved.cidade,
      estado: saved.estado,
      endereco_corrigido_em: saved.endereco_corrigido_em
    };
    const idx = allReports.value.findIndex((i) => i.ocorrenciaId === item.ocorrenciaId);
    if (idx !== -1) {
      allReports.value[idx] = { ...allReports.value[idx], ...fields } as ReportedIncidentPanelItem;
    }
    selectedItem.value = (idx !== -1 ? allReports.value[idx] : null) || { ...item, ...fields };
    const msg = item.revisada
      ? 'Endereço salvo.'
      : 'Endereço salvo. Para encerrar este reporte, escolha “Manter no mapa e mostrar a foto”.';
    isEditingAddress.value = false;
    addressSuccess.value = msg;
    announceSr(msg);
    void focusEditAddressButton();
  } catch (err) {
    const e = err as { code?: string; message?: string };
    addressError.value =
      e?.code === 'INVALID_ADDRESS' && e.message
        ? e.message
        : 'Não foi possível salvar o endereço. Verifique sua conexão e tente novamente.';
  } finally {
    isSavingAddress.value = false;
  }
};

const resetTypeEditState = () => {
  isEditingType.value = false;
  isSavingType.value = false;
  typeError.value = '';
  typeSuccess.value = '';
};

const handleTypeNaturezaChange = () => {
  if (typeForm.value.natureza === 'urbana') {
    typeForm.value.verificacao = '';
  }
  typeError.value = '';
};

const startTypeEdit = async () => {
  const item = selectedItem.value;
  if (!item) return;
  const natureza: IncidentNatureza =
    String(item.natureza || '').trim() === 'urbana' ? 'urbana' : 'infracao_veicular';
  typeForm.value = {
    natureza,
    verificacao: natureza === 'urbana' ? '' : normalizeVerificacao(item.verificacao)
  };
  typeError.value = '';
  typeSuccess.value = '';
  isEditingType.value = true;
  await nextTick();
  typeFirstInputRef.value?.scrollIntoView({ block: 'nearest' });
  typeFirstInputRef.value?.focus();
};

const focusEditTypeButton = async () => {
  await nextTick();
  document.getElementById('reports-edit-type-btn')?.focus();
};

const cancelTypeEdit = () => {
  if (isSavingType.value) return;
  isEditingType.value = false;
  typeError.value = '';
  void focusEditTypeButton();
};

const saveType = async () => {
  const item = selectedItem.value;
  if (!item || isSavingType.value) return;
  if (userProfile.value?.role !== 'admin') {
    typeError.value = 'Ação permitida apenas para administradores.';
    return;
  }
  typeError.value = '';
  isSavingType.value = true;
  try {
    const saved = await updateIncidentTypeInFirebase({
      item,
      type: { ...typeForm.value },
      editorLabel: getReviewerLabel()
    });
    const fields = { natureza: saved.natureza, verificacao: saved.verificacao };
    const idx = allReports.value.findIndex((i) => i.ocorrenciaId === item.ocorrenciaId);
    if (idx !== -1) {
      allReports.value[idx] = { ...allReports.value[idx], ...fields } as ReportedIncidentPanelItem;
    }
    selectedItem.value = (idx !== -1 ? allReports.value[idx] : null) || { ...item, ...fields };
    const msg =
      item.revisada || isDuplicityReviewItem(item)
        ? 'Tipo de ocorrência salvo.'
        : 'Tipo de ocorrência salvo. Para encerrar este reporte, escolha “Manter no mapa e mostrar a foto”.';
    isEditingType.value = false;
    typeSuccess.value = msg;
    announceSr(msg);
    void focusEditTypeButton();
  } catch (err) {
    const e = err as { code?: string; message?: string };
    typeError.value =
      (e?.code === 'INVALID_TYPE' || e?.code === 'PERMISSION_DENIED' || e?.code === 'NOT_FOUND') &&
      e.message
        ? e.message
        : 'Não foi possível salvar o tipo de ocorrência. Verifique sua conexão e tente novamente.';
  } finally {
    isSavingType.value = false;
  }
};

const resetPhotoEditState = () => {
  isPhotoBlurEditorOpen.value = false;
  isSavingEditedPhoto.value = false;
  photoEditError.value = '';
  photoEditSuccess.value = '';
  photoBlurEditorTargetIndex.value = 0;
  photoBlurEditorTargetUrl.value = '';
};

const openPhotoBlurEditor = () => {
  const item = selectedItem.value;
  if (!item || userProfile.value?.role !== 'admin') return;
  const list = selectedItemPhotosList.value;
  const targetIdx: 0 | 1 = adminSelectedPhotoIndex.value === 1 && list.length > 1 ? 1 : 0;
  const targetUrl = list[targetIdx] || currentAdminSelectedPhotoUrl.value || '';
  if (!targetUrl) return;
  photoEditError.value = '';
  photoEditSuccess.value = '';
  photoBlurEditorTargetIndex.value = targetIdx;
  photoBlurEditorTargetUrl.value = targetUrl;
  isPhotoBlurEditorOpen.value = true;
};

const closePhotoBlurEditor = () => {
  if (isSavingEditedPhoto.value) return;
  isPhotoBlurEditorOpen.value = false;
  photoEditError.value = '';
};

const focusEditPhotoButton = async () => {
  await nextTick();
  document.getElementById('reports-edit-photo-btn')?.focus();
};

const handleSaveEditedPhoto = async (payload: {
  imageDataUrl: string;
  photoIndex: 0 | 1;
  regionsCount: number;
}) => {
  const item = selectedItem.value;
  if (!item || isSavingEditedPhoto.value) return;
  if (userProfile.value?.role !== 'admin') {
    photoEditError.value = 'Ação permitida apenas para administradores.';
    return;
  }
  photoEditError.value = '';
  isSavingEditedPhoto.value = true;
  try {
    const saved = await replaceIncidentPhotoInFirebase({
      item,
      photoIndex: payload.photoIndex,
      imageDataUrl: payload.imageDataUrl,
      editorLabel: getReviewerLabel()
    });
    const fields = {
      fotoUrl: saved.fotoUrl,
      fotoUrl2: saved.fotoUrl2,
      fotosUrls: saved.fotosUrls
    };
    const idx = allReports.value.findIndex((i) => i.ocorrenciaId === item.ocorrenciaId);
    if (idx !== -1) {
      allReports.value[idx] = { ...allReports.value[idx], ...fields } as ReportedIncidentPanelItem;
    }
    selectedItem.value = (idx !== -1 ? allReports.value[idx] : null) || { ...item, ...fields };
    isPhotoBlurEditorOpen.value = false;
    const msg =
      item.revisada || isDuplicityReviewItem(item)
        ? 'Nova foto com desfoque manual salva no lugar da anterior.'
        : 'Nova foto com desfoque manual salva no lugar da anterior. Para encerrar este reporte, escolha “Manter no mapa e mostrar a foto”.';
    photoEditSuccess.value = msg;
    announceSr(msg);
    void focusEditPhotoButton();
  } catch (err) {
    const e = err as { code?: string; message?: string };
    photoEditError.value =
      (e?.code === 'INVALID_IMAGE' || e?.code === 'PERMISSION_DENIED' || e?.code === 'NOT_FOUND') &&
      e.message
        ? e.message
        : 'Não foi possível salvar a nova foto. Verifique sua conexão e tente novamente.';
  } finally {
    isSavingEditedPhoto.value = false;
  }
};

const adminSelectedPhotoIndex = ref(0);
const adminOrigDuplicityPhotoIndex = ref(0);

watch(
  () => selectedItem.value?.ocorrenciaId,
  () => {
    adminSelectedPhotoIndex.value = 0;
    adminOrigDuplicityPhotoIndex.value = 0;
    pendingConfirm.value = null;
    removalMotive.value = '';
    motiveError.value = '';
    isRedeciding.value = false;
    isSelectedItemStale.value = false;
    staleNoticeMessage.value = '';
    resetAddressEditState();
    resetTypeEditState();
    resetPhotoEditState();
  }
);

const isDuplicityReviewItem = (item?: ReportedIncidentPanelItem | null): boolean => {
  if (!item) return false;
  return Boolean(item.possivel_duplicidade || item.resultado_revisao === 'indefinido');
};

const isShowingDuplicityComparison = computed(() =>
  Boolean(
    selectedItem.value?.duplicidade_original_fotoUrl &&
      (isDuplicityReviewItem(selectedItem.value) || selectedItem.value.resultado_revisao === 'duplicidade')
  )
);

const selectedItemPhotosList = computed(() => {
  const item = selectedItem.value;
  if (!item) return [];
  if (Array.isArray(item.fotosUrls) && item.fotosUrls.length > 0) {
    return item.fotosUrls.filter(Boolean);
  }
  return [item.fotoUrl, item.fotoUrl2].filter(Boolean) as string[];
});

const currentAdminSelectedPhotoUrl = computed(() => {
  const list = selectedItemPhotosList.value;
  if (list.length === 0) return selectedItem.value?.fotoUrl || '';
  return list[adminSelectedPhotoIndex.value] || list[0];
});

const toggleAdminSelectedPhoto = () => {
  const list = selectedItemPhotosList.value;
  if (list.length <= 1) return;
  adminSelectedPhotoIndex.value = (adminSelectedPhotoIndex.value + 1) % list.length;
};

const selectedItemOrigDuplicityPhotosList = computed(() => {
  const item = selectedItem.value;
  if (!item) return [];
  return [
    item.duplicidade_original_fotoUrl,
    item.duplicidade_original_fotoUrl2
  ].filter(Boolean) as string[];
});

const currentAdminOrigDuplicityPhotoUrl = computed(() => {
  const list = selectedItemOrigDuplicityPhotosList.value;
  if (list.length === 0) return selectedItem.value?.duplicidade_original_fotoUrl || '';
  return list[adminOrigDuplicityPhotoIndex.value] || list[0];
});

const toggleAdminOrigDuplicityPhoto = () => {
  const list = selectedItemOrigDuplicityPhotosList.value;
  if (list.length <= 1) return;
  adminOrigDuplicityPhotoIndex.value = (adminOrigDuplicityPhotoIndex.value + 1) % list.length;
};

// F41/F42: galerias com alt contextual e índice ativo
const openDuplicityGallery = (side: 'orig' | 'current') => {
  const item = selectedItem.value;
  if (!item) return;
  const where = formatShortLocation(item);
  const origList = selectedItemOrigDuplicityPhotosList.value;
  const currList = selectedItemPhotosList.value;
  const gallery: PanelLightboxPhoto[] = [
    ...origList.map((url, idx) => ({
      url,
      alt: `1ª ocorrência (original) — foto ${idx + 1} de ${origList.length} em ${where}`,
      caption: `1ª ocorrência (original) · ${where}`
    })),
    ...currList.map((url, idx) => ({
      url,
      alt: `2ª ocorrência (possível duplicidade) — foto ${idx + 1} de ${currList.length} em ${where}`,
      caption: `2ª ocorrência (possível duplicidade) · ${where}`
    }))
  ];
  if (gallery.length === 0) return;
  const startIndex =
    side === 'orig'
      ? Math.min(adminOrigDuplicityPhotoIndex.value, Math.max(0, origList.length - 1))
      : origList.length + Math.min(adminSelectedPhotoIndex.value, Math.max(0, currList.length - 1));
  openPanelLightbox(gallery, startIndex);
};

const openSelectedGallery = () => {
  const item = selectedItem.value;
  if (!item) return;
  const where = formatShortLocation(item);
  const list = selectedItemPhotosList.value;
  if (list.length === 0) return;
  const gallery: PanelLightboxPhoto[] = list.map((url, idx) => ({
    url,
    alt: `Ocorrência reportada — foto ${idx + 1} de ${list.length} em ${where}`,
    caption: where
  }));
  openPanelLightbox(gallery, Math.min(adminSelectedPhotoIndex.value, gallery.length - 1));
};

const parseReportTimestamp = (item: ReportedIncidentPanelItem): number => {
  const raw = item.ultima_data_report || item.data_report || item.data || '';
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : 0;
};

const sortReportList = (items: ReportedIncidentPanelItem[]): ReportedIncidentPanelItem[] => {
  const copy = [...items];
  if (reportSortBy.value === 'most_reported') {
    copy.sort((a, b) => (b.total_reports || 1) - (a.total_reports || 1) || parseReportTimestamp(a) - parseReportTimestamp(b));
  } else if (reportSortBy.value === 'newest') {
    copy.sort((a, b) => parseReportTimestamp(b) - parseReportTimestamp(a));
  } else {
    copy.sort((a, b) => parseReportTimestamp(a) - parseReportTimestamp(b));
  }
  return copy;
};

const baseFilteredReports = computed(() => {
  const query = normalizePanelSearch(reportSearchQuery.value);
  const targetUf = reportFilterEstado.value.trim().toUpperCase();
  const targetCity = normalizeSearchText(reportFilterCidade.value);
  const targetBairro = normalizeSearchText(reportFilterBairro.value);
  const targetNatureza = reportFilterNatureza.value;

  return allReports.value.filter((item) => {
    if (query) {
      const haystack = normalizePanelSearch(
        [
          item.id,
          item.ocorrenciaId,
          item.duplicidade_de_id,
          item.rua,
          item.bairro,
          item.cidade,
          item.descricao,
          item.motivo_report,
          item.motivo_denuncia
        ]
          .filter(Boolean)
          .join(' ')
      );
      if (!haystack.includes(query)) return false;
    }
    if (targetUf) {
      const itemUf = (normalizeState(item.estado || '') || item.estado || '').trim().toUpperCase();
      if (itemUf !== targetUf) return false;
    }
    if (targetCity && normalizeSearchText(item.cidade) !== targetCity) {
      return false;
    }
    if (targetBairro && !normalizeSearchText(item.bairro).includes(targetBairro)) {
      return false;
    }
    if (targetNatureza) {
      const itemNatureza = item.natureza === 'urbana' ? 'urbana' : 'transito';
      if (itemNatureza !== targetNatureza) return false;
    }
    return true;
  });
});

const pendingItems = computed(() =>
  sortReportList(baseFilteredReports.value.filter((item) => !item.revisada))
);

const reviewedItems = computed(() => {
  const targetVerdict = reportFilterVerdict.value;
  return sortReportList(
    baseFilteredReports.value.filter((item) => {
      if (!item.revisada) return false;
      if (targetVerdict && item.resultado_revisao !== targetVerdict) return false;
      return true;
    })
  );
});

const filteredItems = computed(() =>
  activeTab.value === 'pendentes' ? pendingItems.value : reviewedItems.value
);

// F19: badge da aba principal sempre reflete o total pendente sem filtro
const totalUnfilteredPendingCount = computed(
  () => allReports.value.filter((item) => !item.revisada).length
);

const isRecentlyDecided = (item?: ReportedIncidentPanelItem | null) =>
  Boolean(item && recentlyDecidedId.value && item.ocorrenciaId === recentlyDecidedId.value);

watch(filteredItems, (list) => {
  if (pendingDeepLinkItemId.value && allReports.value.length > 0) {
    const deepMatch = allReports.value.find(
      (i) => i.ocorrenciaId === pendingDeepLinkItemId.value || i.id === pendingDeepLinkItemId.value
    );
    pendingDeepLinkItemId.value = '';
    if (deepMatch) {
      activeTab.value = deepMatch.revisada ? 'revisadas' : 'pendentes';
      selectedItem.value = deepMatch;
      loadNoteForItem(deepMatch);
      return;
    }
  }
  if (!selectedItem.value) {
    selectedItem.value = list[0] || null;
    loadNoteForItem(selectedItem.value);
    return;
  }
  if (isRecentlyDecided(selectedItem.value)) {
    const fresh = allReports.value.find((i) => i.ocorrenciaId === selectedItem.value?.ocorrenciaId);
    if (fresh && fresh !== selectedItem.value) selectedItem.value = fresh;
    return;
  }
  if (isSelectedItemStale.value || hasDirtyEditsFor(selectedItem.value)) {
    return;
  }
  const stillExists = list.some((i) => i.ocorrenciaId === selectedItem.value?.ocorrenciaId);
  if (!stillExists) {
    selectedItem.value = list[0] || null;
    loadNoteForItem(selectedItem.value);
  }
});

// Sincronização leve de status e item na URL quando a aba está ativa (F35)
const syncQueryWithSelection = () => {
  if (!props.active) return;
  const targetStatus = activeTab.value;
  const targetItem = selectedItem.value?.ocorrenciaId || '';
  const currentStatus = String(route.query.status || '');
  const currentItem = String(route.query.item || '');
  if (currentStatus === targetStatus && currentItem === targetItem) return;
  const nextQuery: Record<string, any> = { ...route.query, status: targetStatus };
  if (targetItem) nextQuery.item = targetItem;
  else delete nextQuery.item;
  void router.replace({ query: nextQuery });
};

const hydrateFromRouteQuery = () => {
  if (!props.active) return;
  const qStatus = String(route.query.status || '');
  if (qStatus === 'pendentes' || qStatus === 'revisadas') {
    activeTab.value = qStatus;
  }
  const qItem = String(route.query.item || '').trim();
  if (qItem && selectedItem.value?.ocorrenciaId !== qItem) {
    const found = allReports.value.find((i) => i.ocorrenciaId === qItem || i.id === qItem);
    if (found) {
      activeTab.value = found.revisada ? 'revisadas' : 'pendentes';
      selectedItem.value = found;
      loadNoteForItem(found);
    } else {
      pendingDeepLinkItemId.value = qItem;
    }
  }
};

watch(() => props.active, (isActive) => {
  if (isActive) {
    hydrateFromRouteQuery();
    syncQueryWithSelection();
  }
});

watch([activeTab, () => selectedItem.value?.ocorrenciaId], () => {
  syncQueryWithSelection();
});

const lastUpdatedAt = ref<number | null>(null);
const lastUpdatedLabel = computed(() => formatPanelUpdatedAt(lastUpdatedAt.value));

const dismissStaleAndSync = () => {
  isSelectedItemStale.value = false;
  staleNoticeMessage.value = '';
  const current = selectedItem.value;
  if (current) {
    clearNoteDraft(current.ocorrenciaId);
    const fresh = allReports.value.find((i) => i.ocorrenciaId === current.ocorrenciaId);
    if (fresh && Boolean(fresh.revisada) === (activeTab.value === 'revisadas')) {
      selectedItem.value = fresh;
      loadNoteForItem(fresh);
      return;
    }
  }
  selectedItem.value = filteredItems.value[0] || null;
  loadNoteForItem(selectedItem.value);
};

const loadReports = async (options?: { silent?: boolean } | Event) => {
  if (!userProfile.value || userProfile.value.role !== 'admin') return;
  const isSilent = Boolean(
    options && typeof options === 'object' && 'silent' in options && options.silent && allReports.value.length > 0
  );
  if (!isSilent) {
    isLoadingReports.value = true;
    reportsLoadError.value = '';
  }
  try {
    if (!userProfile.value.nomeCompleto) {
      const refreshedProfile = await refreshCurrentMulteiPanelProfile();
      if (refreshedProfile) {
        userProfile.value = refreshedProfile;
      }
    }
    const items = await fetchReportedIncidentsForPanel();
    allReports.value = items;
    reportsLoadError.value = '';
    lastUpdatedAt.value = Date.now();

    if (pendingDeepLinkItemId.value) {
      const deepMatch = items.find(
        (i) => i.ocorrenciaId === pendingDeepLinkItemId.value || i.id === pendingDeepLinkItemId.value
      );
      pendingDeepLinkItemId.value = '';
      if (deepMatch) {
        activeTab.value = deepMatch.revisada ? 'revisadas' : 'pendentes';
        selectedItem.value = deepMatch;
        loadNoteForItem(deepMatch);
        return;
      }
    }

    const currentList = activeTab.value === 'pendentes' ? pendingItems.value : reviewedItems.value;
    if (selectedItem.value) {
      const updatedSelected = items.find((i) => i.ocorrenciaId === selectedItem.value?.ocorrenciaId);
      const matchesTab =
        updatedSelected &&
        (Boolean(updatedSelected.revisada) === (activeTab.value === 'revisadas') ||
          isRecentlyDecided(updatedSelected));
      if (matchesTab && updatedSelected) {
        selectedItem.value = updatedSelected;
        if (!isSilent && !hasDirtyEditsFor(updatedSelected)) {
          loadNoteForItem(updatedSelected);
        }
        return;
      }
      if (isSilent && hasDirtyEditsFor(selectedItem.value)) {
        isSelectedItemStale.value = true;
        staleNoticeMessage.value = updatedSelected
          ? 'Esta ocorrência foi revisada em outra sessão enquanto você editava. Seu rascunho foi mantido abaixo.'
          : 'Esta ocorrência foi removida da fila em outra sessão enquanto você editava. Seu rascunho foi mantido abaixo.';
        return;
      }
    }
    recentlyDecidedId.value = null;
    selectedItem.value = currentList[0] || null;
    loadNoteForItem(selectedItem.value);
  } catch (err) {
    console.warn('[painel] Erro ao carregar reportadas:', err);
    if (!isSilent || allReports.value.length === 0) {
      reportsLoadError.value =
        'Não foi possível carregar as ocorrências reportadas. Verifique sua conexão e tente novamente.';
    }
  } finally {
    if (!isSilent) {
      isLoadingReports.value = false;
    }
  }
};

const resetTransientDecisionState = () => {
  decisionError.value = '';
  recentlyDecidedId.value = null;
  pendingConfirm.value = null;
  isRedeciding.value = false;
  isSelectedItemStale.value = false;
  staleNoticeMessage.value = '';
};

const selectTab = (tab: SubTab) => {
  activeTab.value = tab;
  if (tab === 'pendentes') reportFilterVerdict.value = '';
  resetTransientDecisionState();
  const list = tab === 'pendentes' ? pendingItems.value : reviewedItems.value;
  selectedItem.value = list[0] || null;
  loadNoteForItem(selectedItem.value);
};

const onSubTabKeydown = (event: KeyboardEvent) => {
  const currentIdx = SUB_TABS.indexOf(activeTab.value);
  let nextIdx = -1;
  if (event.key === 'ArrowRight') nextIdx = (currentIdx + 1) % SUB_TABS.length;
  else if (event.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + SUB_TABS.length) % SUB_TABS.length;
  else if (event.key === 'Home') nextIdx = 0;
  else if (event.key === 'End') nextIdx = SUB_TABS.length - 1;
  if (nextIdx < 0) return;
  event.preventDefault();
  const nextTab = SUB_TABS[nextIdx] as SubTab;
  if (nextTab !== activeTab.value) selectTab(nextTab);
  void nextTick(() => {
    document.getElementById(`reports-subtab-${nextTab}`)?.focus();
  });
};

// Celular (<= 960px)
const isMobile = ref(false);
const mobileDetailOpen = ref(false);
let mobileMql: MediaQueryList | null = null;

const handleMobileChange = (event: MediaQueryListEvent | MediaQueryList) => {
  isMobile.value = event.matches;
  if (!event.matches) mobileDetailOpen.value = false;
};

const focusDetailHeading = async () => {
  await nextTick();
  detailHeadingRef.value?.scrollIntoView({ block: 'start' });
  detailHeadingRef.value?.focus();
};

const openMobileDetail = async () => {
  if (!isMobile.value) return;
  mobileDetailOpen.value = true;
  await focusDetailHeading();
};

const backToList = async () => {
  const targetId = selectedItem.value?.ocorrenciaId || '';
  mobileDetailOpen.value = false;
  await nextTick();
  let target: HTMLElement | null = null;
  if (targetId && rootRef.value) {
    const buttons = Array.from(rootRef.value.querySelectorAll<HTMLElement>('[data-item-id]'));
    target = buttons.find((btn) => btn.dataset.itemId === targetId) || null;
  }
  (target || document.getElementById(`reports-subtab-${activeTab.value}`))?.focus();
};

const selectIncident = (item: ReportedIncidentPanelItem, opts?: { openDetail?: boolean }) => {
  if (selectedItem.value?.ocorrenciaId !== item.ocorrenciaId) {
    resetTransientDecisionState();
  }
  selectedItem.value = item;
  loadNoteForItem(item);
  decisionError.value = '';
  if (opts?.openDetail) void openMobileDetail();
};

const getMapStatus = (item: ReportedIncidentPanelItem): { cls: string; icon: PanelIconName; label: string } => {
  if (item.ativo && item.em_revisao_denuncia && !item.revisada) {
    return { cls: 'is-map-review', icon: 'flag', label: 'No mapa · Em revisão (foto oculta ao público)' };
  }
  if (item.ativo) {
    return { cls: 'is-map-active', icon: 'check-circle', label: 'No mapa' };
  }
  return { cls: 'is-map-inactive', icon: 'ban', label: 'Fora do mapa' };
};

const getVerdictInfo = (
  decision?: ReportReviewDecision | ''
): { tone: DecisionTone; icon: PanelIconName; label: string; shortLabel: string } => {
  if (decision === 'nao_duplicidade') {
    return {
      tone: 'positive',
      icon: 'check-circle',
      label: 'Não é duplicidade — mantida e contada',
      shortLabel: 'Não é duplicidade'
    };
  }
  if (decision === 'indefinido') {
    return {
      tone: 'neutral',
      icon: 'sliders',
      label: 'Indefinido — mantida agrupada',
      shortLabel: 'Agrupada'
    };
  }
  if (decision === 'duplicidade') {
    return {
      tone: 'destructive',
      icon: 'ban',
      label: 'Duplicidade — removida do mapa',
      shortLabel: 'Duplicidade'
    };
  }
  if (decision === 'procedente') {
    return {
      tone: 'destructive',
      icon: 'ban',
      label: 'Removida do mapa',
      shortLabel: 'Removida'
    };
  }
  return {
    tone: 'positive',
    icon: 'check-circle',
    label: 'Mantida no mapa',
    shortLabel: 'Mantida'
  };
};

const getReviewedBannerTitle = (decision?: ReportReviewDecision | ''): string => {
  if (decision === 'nao_duplicidade') {
    return 'Não é duplicidade: mantida no mapa e contada nas estatísticas.';
  }
  if (decision === 'indefinido') {
    return 'Indefinido: mantida no mapa agrupada com a original, sem contar nas estatísticas.';
  }
  if (decision === 'duplicidade') {
    return 'Removida do mapa por ser duplicidade de outra ocorrência.';
  }
  if (decision === 'procedente') {
    return 'Removida do mapa: o reporte procede (a ocorrência tem problema).';
  }
  return 'Mantida no mapa com a foto visível: o reporte não procede.';
};

const historyTitle = computed(() => {
  const item = selectedItem.value;
  if (!item) return '';
  if (isDuplicityReviewItem(item) && item.total_reports <= 1) {
    return 'Possível duplicidade detectada automaticamente';
  }
  if (item.total_reports > 1) return `Solicitações de revisão (${item.total_reports})`;
  return 'Motivo do reporte';
});

const getHistoryStepLabel = (entry: { motivo?: string }, idx: number) =>
  idx === 0 && entry.motivo?.startsWith('Possível duplicidade detectada pelo sistema')
    ? 'Detecção automática'
    : `${idx + 1}ª solicitação`;

const hasNextPending = computed(() =>
  pendingItems.value.some((i) => i.ocorrenciaId !== selectedItem.value?.ocorrenciaId)
);

const nextPendingCountLabel = computed(() => {
  const count = pendingItems.value.filter((i) => i.ocorrenciaId !== selectedItem.value?.ocorrenciaId).length;
  return count === 1 ? '1 ocorrência pendente' : `${count} ocorrências pendentes`;
});

const goToNextPending = async () => {
  const next = pendingItems.value.find((i) => i.ocorrenciaId !== selectedItem.value?.ocorrenciaId);
  if (!next) return;
  resetTransientDecisionState();
  activeTab.value = 'pendentes';
  selectedItem.value = next;
  loadNoteForItem(next);
  await focusDetailHeading();
};

const formatShortLocation = (item: ReportedIncidentPanelItem) => {
  const cityState = [item.cidade, item.estado].filter(Boolean).join('/');
  const streetPart = [item.rua, item.bairro].filter(Boolean).join(' - ');
  if (streetPart && cityState) return `${streetPart} (${cityState})`;
  return streetPart || cityState || 'Local sem endereço informado';
};

// F67: aceita coordenada 0°
const hasCoords = (item: ReportedIncidentPanelItem) =>
  hasPanelCoords(item.latitude, item.longitude);

const openConfirm = async (decision: ReportReviewDecision) => {
  const item = selectedItem.value;
  if (!item) return;
  confirmReturnFocusEl = (document.activeElement as HTMLElement | null) || null;
  const where = formatShortLocation(item);
  const reason =
    decision === 'duplicidade'
      ? 'é duplicidade de outra ocorrência já registrada'
      : 'o reporte procede (a ocorrência tem problema)';
  const lgpdWarning =
    item.natureza === 'urbana'
      ? 'Atenção (LGPD): eventuais e-mails de cidadãos inscritos em “Me avise quando resolver” para esta ocorrência serão excluídos permanentemente e não serão restaurados caso ela seja reativada.'
      : '';
  pendingConfirm.value = {
    decision,
    title: 'Confirmar remoção do mapa?',
    summary: `A ocorrência em ${where} deixará de aparecer no mapa público. Motivo: ${reason}.`,
    lgpdWarning
  };
  decisionError.value = '';
  await nextTick();
  confirmCancelBtnRef.value?.focus();
};

const cancelConfirm = async () => {
  pendingConfirm.value = null;
  await nextTick();
  const el = confirmReturnFocusEl;
  confirmReturnFocusEl = null;
  if (el && el.isConnected) el.focus();
};

const requestRemoval = () => {
  if (!removalMotive.value) {
    motiveError.value = 'Escolha o motivo da remoção antes de continuar.';
    void nextTick(() => document.getElementById('reports-motive-procedente')?.focus());
    return;
  }
  void openConfirm(removalMotive.value);
};

const requestDuplicityRemoval = () => {
  void openConfirm('duplicidade');
};

const confirmPendingDecision = async () => {
  const pending = pendingConfirm.value;
  if (!pending) return;
  const ok = await handleReviewDecision(pending.decision);
  if (ok) {
    pendingConfirm.value = null;
    confirmReturnFocusEl = null;
  }
};

const handleReviewDecision = async (decision: ReportReviewDecision): Promise<boolean> => {
  if (!selectedItem.value || isSubmittingDecision.value) return false;
  isSubmittingDecision.value = true;
  decisionError.value = '';

  try {
    const reviewerLabel = getReviewerLabel();
    const updated = await reviewReportedIncidentInFirebase({
      item: selectedItem.value,
      decision,
      observacaoAdmin: adminNote.value.slice(0, NOTE_MAX),
      reviewerEmail: reviewerLabel
    });

    clearNoteDraft(updated.ocorrenciaId);
    recentlyDecidedId.value = updated.ocorrenciaId;

    const idx = allReports.value.findIndex((i) => i.ocorrenciaId === updated.ocorrenciaId);
    if (idx !== -1) {
      const clearOrigPhoto = decision === 'nao_duplicidade' || decision === 'improcedente';
      allReports.value[idx] = {
        ...allReports.value[idx],
        ...updated,
        duplicidade_original_fotoUrl: clearOrigPhoto
          ? undefined
          : updated.duplicidade_original_fotoUrl || allReports.value[idx].duplicidade_original_fotoUrl
      };
    }

    const srMessages: Record<ReportReviewDecision, string> = {
      nao_duplicidade: 'Decisão salva: não é duplicidade. A ocorrência continua no mapa e passa a contar nas estatísticas.',
      indefinido: 'Decisão salva: indefinido. A ocorrência continua no mapa agrupada, sem contar nas estatísticas.',
      duplicidade: 'Decisão salva: duplicidade. A ocorrência foi removida do mapa.',
      improcedente: 'Decisão salva: a ocorrência continua no mapa e a foto voltou a aparecer.',
      procedente: 'Decisão salva: a ocorrência foi removida do mapa.'
    };
    announceSr(srMessages[decision] || 'Decisão salva.');

    // "Me avise quando resolver": ocorrência saiu do mapa → inscrições excluídas sem envio (LGPD)
    if ((decision === 'procedente' || decision === 'duplicidade') && updated.natureza === 'urbana') {
      void discardResolutionAlerts(updated.ocorrenciaId);
    }

    selectedItem.value = (idx !== -1 ? allReports.value[idx] : null) || updated;
    loadNoteForItem(selectedItem.value);
    removalMotive.value = '';
    pendingConfirm.value = null;
    isRedeciding.value = false;
    isSelectedItemStale.value = false;
    staleNoticeMessage.value = '';
    await nextTick();
    resultBannerRef.value?.focus();
    return true;
  } catch {
    decisionError.value = 'Não foi possível salvar a decisão. Verifique sua conexão e tente novamente.';
    return false;
  } finally {
    isSubmittingDecision.value = false;
  }
};

watch(
  totalUnfilteredPendingCount,
  (count) => emit('pending-count', count),
  { immediate: true }
);

let liveReportsDebounceTimer: ReturnType<typeof setTimeout> | null = null;

const scheduleSilentRefresh = () => {
  if (!userProfile.value || userProfile.value.role !== 'admin') return;
  if (liveReportsDebounceTimer) clearTimeout(liveReportsDebounceTimer);
  liveReportsDebounceTimer = setTimeout(() => {
    liveReportsDebounceTimer = null;
    void loadReports({ silent: true });
  }, 350);
};

const focusIncident = async (ocorrenciaId?: string) => {
  resetTransientDecisionState();
  await loadReports({ silent: true });
  if (ocorrenciaId) {
    const match = allReports.value.find((i) => i.ocorrenciaId === ocorrenciaId || i.id === ocorrenciaId);
    if (match) {
      activeTab.value = match.revisada ? 'revisadas' : 'pendentes';
      if (!filteredItems.value.some((i) => i.ocorrenciaId === match.ocorrenciaId)) {
        clearReportFilters();
      }
      selectIncident(match, { openDetail: true });
      return;
    }
  }
  activeTab.value = 'pendentes';
  if (pendingItems.value[0]) {
    selectIncident(pendingItems.value[0], { openDetail: true });
  }
};

// Atalhos globais do painel (/, J, K, N)
const focusSearch = () => {
  searchInputRef.value?.focus();
  searchInputRef.value?.select?.();
};

const selectAdjacent = (delta: 1 | -1) => {
  const list = filteredItems.value;
  if (list.length === 0) return;
  const idx = selectedItem.value
    ? list.findIndex((i) => i.ocorrenciaId === selectedItem.value?.ocorrenciaId)
    : -1;
  const nextIdx = idx < 0 ? 0 : Math.min(list.length - 1, Math.max(0, idx + delta));
  const next = list[nextIdx];
  if (next) selectIncident(next);
};

const selectNextPending = () => {
  void goToNextPending();
};

const clearSelection = () => {
  selectedItem.value = null;
  mobileDetailOpen.value = false;
  resetTransientDecisionState();
};

const resetState = () => {
  allReports.value = [];
  selectedItem.value = null;
  noteDrafts.value = {};
  adminNote.value = '';
  reportsLoadError.value = '';
  mobileDetailOpen.value = false;
  lastUpdatedAt.value = null;
  resetTransientDecisionState();
  resetAddressEditState();
  resetTypeEditState();
  resetPhotoEditState();
};

const unregisterDirty = registerDirtyChecker?.('reports', () => hasAnyDirtyState.value);

onMounted(() => {
  hydrateFromRouteQuery();
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mobileMql = window.matchMedia(MOBILE_QUERY);
    handleMobileChange(mobileMql);
    mobileMql.addEventListener?.('change', handleMobileChange);
  }
});

onBeforeUnmount(() => {
  unregisterDirty?.();
  if (liveReportsDebounceTimer) {
    clearTimeout(liveReportsDebounceTimer);
    liveReportsDebounceTimer = null;
  }
  mobileMql?.removeEventListener?.('change', handleMobileChange);
  mobileMql = null;
});

defineExpose({
  refresh: loadReports,
  scheduleSilentRefresh,
  focusIncident,
  focusSearch,
  selectAdjacent,
  selectNextPending,
  clearSelection,
  resetState
});
</script>

<style scoped>
.repeat-report-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.18rem 0.6rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.map-visibility-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
}

.is-map-active {
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.is-map-inactive {
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
  border: 1px solid var(--pp-red-border);
}

/* F49: migrado para tokens --pp-amber-* */
.is-map-review {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.reports-history-box {
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  border-radius: 14px;
  padding: 1rem 1.1rem;
}

.history-box-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.multi-review-tag {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.16rem 0.58rem;
  border-radius: 9999px;
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.history-timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.history-entry {
  padding: 0.65rem 0.85rem;
  border-radius: 10px;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
}

/* F78: borda uniforme sem barra lateral espessa (side-tab) */
.history-entry.is-decision-entry {
  border-width: 1.5px;
}

.history-entry.is-tone-positive {
  border-color: var(--pp-green-border);
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
}

.history-entry.is-tone-destructive {
  border-color: var(--pp-red-border);
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
}

.history-entry.is-tone-neutral {
  border-color: var(--pp-amber-border);
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
}

.history-entry-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.2rem;
}

.history-step-num {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.history-step-date {
  font-size: 0.75rem;
  color: var(--pp-text-secondary);
}

/* F73: piso mínimo 0.75rem */
.history-after-review-tag {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.12rem 0.5rem;
  border-radius: 9999px;
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.history-entry-reason {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--pp-text-primary);
  line-height: 1.45;
}

.history-entry-reason.is-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  font-weight: 600;
  color: inherit;
}

.history-entry.is-decision-entry .history-step-num,
.history-entry.is-decision-entry .history-step-date {
  color: inherit;
}

/* F14: comparativo lado a lado no desktop */
.duplicity-photo-compare-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  align-items: start;
}

.duplicity-photo-compare-grid .detail-photo-img {
  max-height: 360px;
}

.duplicity-photo-compare-col {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
}

.duplicity-compare-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.45rem;
  min-height: 36px;
}

.duplicity-compare-label {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.65rem;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 600;
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  border: 1px solid var(--pp-border);
}

/* F49: tokens --pp-amber-* */
.duplicity-compare-label.is-second-photo {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border-color: var(--pp-amber-border);
}

.duplicity-explainer {
  margin: -0.25rem 0 1.15rem;
  padding: 0.75rem 0.95rem;
  border-radius: 12px;
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
  font-size: 0.86rem;
  font-weight: 500;
  line-height: 1.45;
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
}

.header-refresh-group {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.25rem;
}

.last-updated-label {
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--pp-text-secondary);
}

.detail-header-main {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
}

.detail-title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  overflow-wrap: anywhere;
}

.detail-title:focus,
.empty-title:focus {
  outline: none;
}

.is-rotated {
  transform: rotate(180deg);
}

/* Grupo "Remover do mapa" */
.removal-group {
  margin: 0;
  padding: 0.9rem 1rem 1rem;
  border-radius: 14px;
  border: 1.5px solid var(--pp-red-border);
  background: var(--pp-surface);
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  min-width: 0;
}

.removal-group:disabled {
  opacity: 0.6;
}

.removal-legend {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.35rem;
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--pp-red-text);
}

.removal-hint {
  margin: 0;
  font-size: 0.84rem;
  color: var(--pp-text-secondary);
}

.removal-option {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  font-size: 0.88rem;
  color: var(--pp-text-primary);
  cursor: pointer;
}

.removal-option input {
  margin-top: 0.2rem;
  width: 1.05rem;
  height: 1.05rem;
  accent-color: var(--pp-danger-solid);
  flex-shrink: 0;
}

.motive-error {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--pp-red-text);
}

.btn-removal-submit {
  margin-top: 0.2rem;
}

/* Confirmação inline */
.confirm-inline {
  padding: 1rem 1.1rem;
  border-radius: 14px;
  border: 1.5px solid var(--pp-red-border);
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.confirm-inline-title {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.confirm-inline-summary {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 400;
  line-height: 1.45;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.confirm-inline-lgpd {
  margin: 0;
  padding: 0.65rem 0.8rem;
  border-radius: 10px;
  background: var(--pp-amber-bg);
  border: 1px solid var(--pp-amber-border);
  color: var(--pp-amber-text);
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.45;
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
}

.confirm-inline-hint {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 500;
}

.confirm-inline-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 0.25rem;
}

.btn-confirm-cancel,
.btn-confirm-destructive {
  min-height: 40px;
  padding: 0.55rem 1.05rem;
  border-radius: var(--pp-btn-radius);
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-confirm-cancel {
  border: 1.5px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
}

.btn-confirm-destructive {
  border: 1.5px solid var(--pp-danger-solid);
  background: var(--pp-danger-solid);
  color: var(--pp-danger-solid-text);
}

.btn-confirm-cancel:disabled,
.btn-confirm-destructive:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* Banners e selos de resultado */
.reviewed-status-banner:focus {
  outline: none;
}

.banner-positive {
  background: var(--pp-green-bg);
  border: 1.5px solid var(--pp-green-border);
  color: var(--pp-green-text);
}

.banner-destructive {
  background: var(--pp-red-bg);
  border: 1.5px solid var(--pp-red-border);
  color: var(--pp-red-text);
}

.banner-neutral {
  background: var(--pp-amber-bg);
  border: 1.5px solid var(--pp-amber-border);
  color: var(--pp-amber-text);
}

.banner-obs {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.verdict-mini-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
}

.verdict-positive {
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.verdict-destructive {
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
  border: 1px solid var(--pp-red-border);
}

.verdict-neutral {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.next-pending-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.btn-next-pending {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.55rem 1.05rem;
  border-radius: var(--pp-btn-radius);
  border: 1px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-next-pending:hover {
  background: var(--pp-accent-hover);
  border-color: var(--pp-accent-hover);
}

.next-pending-count {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 500;
  color: var(--pp-text-secondary);
}

.note-textarea {
  resize: vertical;
  min-height: 84px;
  line-height: 1.45;
}

.note-field-footer {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

.coords-details {
  font-size: 0.84rem;
  font-weight: 600;
}

.coords-details summary {
  cursor: pointer;
  color: var(--pp-text-primary);
  border-radius: 6px;
}

.coords-value {
  display: inline-block;
  margin-top: 0.3rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--pp-text-secondary);
}

.address-report-hint {
  margin-top: 0.85rem;
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  background: var(--pp-amber-bg);
  border: 1px solid var(--pp-amber-border);
  color: var(--pp-amber-text);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
}

.address-report-hint p {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.45;
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
}

.address-value-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
}

.address-value-row + .address-feedback {
  margin-top: 0.4rem;
}

.btn-edit-address,
.btn-address-secondary,
.btn-address-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  min-height: 38px;
  padding: 0.45rem 0.9rem;
  border-radius: var(--pp-btn-radius);
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-edit-address,
.btn-address-secondary {
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
}

.btn-address-primary {
  border: 1px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.btn-address-primary:hover:not(:disabled) {
  background: var(--pp-accent-hover);
  border-color: var(--pp-accent-hover);
}

.btn-edit-address:disabled,
.btn-address-secondary:disabled,
.btn-address-primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.address-edit-form {
  width: 100%;
  padding: 0.95rem;
  border-radius: 12px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.address-form-title {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.address-form-hint {
  margin: 0;
  font-size: 0.82rem;
  color: var(--pp-text-secondary);
}

.address-form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px minmax(0, 1fr);
  gap: 0.65rem;
  align-items: end;
}

.type-value-display {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.type-verificacao-text {
  font-size: 0.86rem;
  font-weight: 500;
  color: var(--pp-text-secondary);
}

.type-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
  align-items: end;
}

.address-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.address-field-full {
  grid-column: 1 / -1;
}

.address-required {
  font-weight: 400;
  color: var(--pp-text-secondary);
}

.address-feedback {
  margin: 0;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  font-size: 0.84rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.address-feedback.is-success {
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.address-feedback.is-error {
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
  border: 1px solid var(--pp-red-border);
}

.address-feedback.is-info {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.address-form-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.address-actions-spacer {
  flex: 1 1 auto;
}

.photo-wrapper-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-top: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
}

.photo-wrapper-actions .btn-expand-photo {
  border-top: none;
  border-radius: 0;
}

.photo-wrapper-actions .btn-expand-photo + .btn-expand-photo {
  border-left: 1px solid var(--pp-border);
}

.photo-wrapper-actions .btn-expand-photo.is-photo-blur-edit {
  color: var(--pp-accent-ink);
}

.photo-wrapper-actions .btn-expand-photo.is-photo-blur-edit:hover {
  background: var(--pp-selected-bg);
}

.photo-edit-feedback {
  margin-top: 0.55rem;
  width: 100%;
  box-sizing: border-box;
}

@media (max-width: 960px) {
  .header-refresh-group {
    align-items: flex-start;
  }

  .duplicity-photo-compare-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .moderation-tab-root.is-mobile-detail-open .occurrences-filter-bar {
    display: none;
  }

  .address-form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* F76: breakpoint unificado em 520px */
@media (max-width: 520px) {
  .address-form-grid,
  .type-form-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .photo-wrapper-actions {
    grid-template-columns: minmax(0, 1fr);
  }

  .photo-wrapper-actions .btn-expand-photo + .btn-expand-photo {
    border-left: none;
    border-top: 1px solid var(--pp-border);
  }
}
</style>
