<template>
  <section
    v-show="active"
    ref="rootRef"
    class="resolutions-review-section moderation-tab-root"
    :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    aria-labelledby="resolutions-heading"
  >
    <!-- ABA: RESOLUÇÕES ENVIADAS POR CIDADÃOS (Admin e Parcerias) -->
    <header class="panel-header">
      <div>
        <h2 id="resolutions-heading" class="panel-main-title">Resoluções enviadas por cidadãos</h2>
        <p class="panel-main-subtitle">
          Compare a foto do “antes” com o “depois” enviado pela comunidade e decida: <strong>confirmar a correção</strong> (publica o antes e depois no mapa e dispara avisos por e-mail aos inscritos) ou <strong>rejeitar a correção</strong> (a ocorrência continua em aberto).
        </p>
      </div>

      <div class="header-refresh-group">
        <button
          type="button"
          class="btn-refresh-list"
          :disabled="isLoadingResolutions"
          @click="loadResolutions"
        >
          <PanelIcon name="refresh" :size="15" />
          <span>{{ isLoadingResolutions ? 'Atualizando...' : 'Atualizar lista' }}</span>
        </button>
        <span v-if="lastUpdatedLabel" class="last-updated-label tabular-nums">{{ lastUpdatedLabel }}</span>
      </div>
    </header>

    <!-- Barra de Filtros -->
    <div class="occurrences-filter-bar" role="region" aria-label="Filtros de resoluções">
      <div class="occurrences-filter-grid" :class="isAdminRole ? 'is-admin-grid' : 'is-partner-grid'">
        <!-- Busca por código, rua ou descrição (F13) -->
        <div class="form-field filter-field">
          <label for="filter-resolution-search" class="field-label">Buscar por código, rua ou descrição</label>
          <div class="bairro-search-wrap">
            <input
              id="filter-resolution-search"
              ref="searchInputRef"
              v-model="resolutionSearchQuery"
              type="search"
              placeholder="Código, rua, bairro ou descrição"
              class="field-input filter-input-with-clear"
            />
            <button
              v-if="resolutionSearchQuery"
              type="button"
              class="btn-inline-clear"
              aria-label="Limpar busca"
              @click="resolutionSearchQuery = ''"
            >
              <PanelIcon name="close" :size="15" />
            </button>
          </div>
        </div>

        <!-- Estado (UF) - Exclusivo Admin -->
        <div v-if="isAdminRole" class="form-field filter-field">
          <label for="filter-resolution-estado" class="field-label">Estado (UF)</label>
          <select
            id="filter-resolution-estado"
            v-model="resolutionFilterEstado"
            class="field-input filter-select"
            @change="handleResolutionEstadoFilterChange"
          >
            <option value="">Todos os estados</option>
            <option v-for="uf in BRAZIL_STATES" :key="uf" :value="uf">
              {{ uf }}
            </option>
          </select>
        </div>

        <!-- Cidade (IBGE, limpa ao trocar UF — F15) - Exclusivo Admin -->
        <div v-if="isAdminRole" class="form-field filter-field">
          <label for="filter-resolution-cidade" class="field-label">
            Cidade {{ resolutionFilterEstado ? `(${resolutionFilterEstado})` : '' }}
          </label>
          <MulteiCitySearchField
            v-model="resolutionFilterCidade"
            :uf="resolutionFilterEstado"
            input-id="filter-resolution-cidade"
            :allow-clear="true"
          />
        </div>

        <!-- Bairro -->
        <div class="form-field filter-field">
          <label for="filter-resolution-bairro" class="field-label">Bairro</label>
          <div class="bairro-search-wrap">
            <input
              id="filter-resolution-bairro"
              v-model="resolutionFilterBairro"
              type="text"
              list="resolution-bairros-datalist"
              placeholder="Todos os bairros"
              class="field-input filter-input-with-clear"
            />
            <button
              v-if="resolutionFilterBairro"
              type="button"
              class="btn-inline-clear"
              aria-label="Limpar filtro de bairro"
              @click="resolutionFilterBairro = ''"
            >
              <PanelIcon name="close" :size="15" />
            </button>
            <datalist id="resolution-bairros-datalist">
              <option v-for="b in availableResolutionBairros" :key="b" :value="b" />
            </datalist>
          </div>
        </div>

        <!-- Ordenação (F43) -->
        <div class="form-field filter-field">
          <label for="filter-resolution-sort" class="field-label">Ordenar por</label>
          <select
            id="filter-resolution-sort"
            v-model="resolutionSortBy"
            class="field-input filter-select"
          >
            <option value="oldest">Mais antigas primeiro</option>
            <option value="newest">Mais recentes</option>
          </select>
        </div>

        <!-- Filtro de veredito em Revisadas (F43) -->
        <div v-if="resolutionActiveTab === 'revisadas'" class="form-field filter-field">
          <label for="filter-resolution-verdict" class="field-label">Resultado da análise</label>
          <select
            id="filter-resolution-verdict"
            v-model="resolutionFilterVerdict"
            class="field-input filter-select"
          >
            <option value="">Todos os resultados</option>
            <option value="procedente">Correção confirmada</option>
            <option value="improcedente">Correção rejeitada</option>
          </select>
        </div>
      </div>

      <div v-if="hasActiveResolutionFilters || !isAdminRole" class="filter-bar-footer">
        <span class="filter-active-summary">
          <template v-if="scopeLabel">{{ scopeLabel }} · </template>
          Exibindo <strong>{{ pendingResolutionItems.length + reviewedResolutionItems.length }}</strong> de <strong>{{ scopedResolutions.length }}</strong> resoluções
        </span>
        <button
          v-if="hasActiveResolutionFilters"
          type="button"
          class="btn-clear-all-filters"
          @click="clearResolutionFilters"
        >
          <PanelIcon name="close" :size="14" />
          <span>Limpar filtros</span>
        </button>
      </div>
    </div>

    <!-- Banner de erro de carregamento (F7) -->
    <div v-if="resolutionsLoadError" class="panel-load-error-banner" role="alert">
      <div class="panel-load-error-copy">
        <PanelIcon name="alert-triangle" :size="20" />
        <div>
          <strong>Erro ao carregar resoluções</strong>
          <p>{{ resolutionsLoadError }}</p>
        </div>
      </div>
      <button type="button" class="btn-retry-load" :disabled="isLoadingResolutions" @click="loadResolutions">
        <PanelIcon name="refresh" :size="15" />
        <span>Tentar novamente</span>
      </button>
    </div>

    <!-- Skeleton inicial (F63) -->
    <div
      v-if="isLoadingResolutions && allResolutions.length === 0"
      class="panel-skeleton-layout"
      role="status"
      aria-label="Carregando resoluções enviadas por cidadãos"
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

    <div
      v-else-if="!resolutionsLoadError || allResolutions.length > 0"
      class="master-detail-grid"
      :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    >
      <!-- COLUNA ESQUERDA: Lista de resoluções -->
      <section class="master-column" aria-labelledby="resolutions-list-heading">
        <h3 id="resolutions-list-heading" class="sr-only">Lista de resoluções para análise</h3>

        <div class="filter-tabs" role="tablist" aria-label="Filtrar por status de análise">
          <button
            v-for="tab in SUB_TABS"
            :id="`resolutions-subtab-${tab}`"
            :key="tab"
            type="button"
            role="tab"
            :aria-selected="resolutionActiveTab === tab ? 'true' : 'false'"
            aria-controls="resolutions-subpanel"
            :tabindex="resolutionActiveTab === tab ? 0 : -1"
            class="filter-tab-btn"
            :class="{ 'is-active': resolutionActiveTab === tab }"
            @click="selectResolutionTab(tab)"
            @keydown="onSubTabKeydown"
          >
            <span>{{ tab === 'pendentes' ? 'Pendentes' : 'Revisadas' }}</span>
            <span class="tab-counter">{{ tab === 'pendentes' ? pendingResolutionItems.length : reviewedResolutionItems.length }}</span>
          </button>
        </div>

        <div
          id="resolutions-subpanel"
          role="tabpanel"
          class="subtab-panel"
          :aria-labelledby="`resolutions-subtab-${resolutionActiveTab}`"
          :tabindex="filteredResolutionItems.length === 0 ? 0 : undefined"
        >
          <div v-if="filteredResolutionItems.length === 0" class="list-empty-state">
            <span class="empty-icon" aria-hidden="true">
              <PanelIcon
                :name="hasActiveResolutionFilters ? 'search' : resolutionActiveTab === 'pendentes' ? 'check-circle' : 'inbox'"
                :size="22"
              />
            </span>
            <template v-if="hasActiveResolutionFilters">
              <p class="empty-title">Nenhuma resolução encontrada para os filtros selecionados</p>
              <p class="empty-desc">Altere ou limpe os filtros acima para ver outras resoluções.</p>
            </template>
            <template v-else-if="resolutionActiveTab === 'pendentes'">
              <p class="empty-title">Nenhuma resolução aguardando análise</p>
              <p class="empty-desc">Todas as resoluções enviadas já foram analisadas.</p>
            </template>
            <template v-else>
              <p class="empty-title">Nenhuma resolução analisada até o momento</p>
              <p class="empty-desc">As correções confirmadas ou rejeitadas aparecerão aqui.</p>
            </template>
          </div>

          <ul v-else class="report-list">
            <li
              v-for="resItem in filteredResolutionItems"
              :key="resItem.id"
              class="report-list-item"
            >
              <button
                type="button"
                class="report-item-btn"
                :class="{ 'is-selected': selectedResolutionItem?.id === resItem.id }"
                :aria-current="selectedResolutionItem?.id === resItem.id ? 'true' : undefined"
                :data-item-id="resItem.id"
                @click="selectResolutionIncident(resItem, { openDetail: true })"
              >
                <div class="report-item-top">
                  <span
                    class="natureza-pill"
                    :class="getPanelCategoryMeta(resItem.natureza || 'urbana').pillClass"
                  >
                    <PanelIcon :name="getPanelCategoryMeta(resItem.natureza || 'urbana').icon" :size="13" />
                    {{ getPanelCategoryMeta(resItem.natureza || 'urbana').label }}
                  </span>
                </div>

                <div class="report-item-location">
                  {{ formatLocation(resItem) }}
                </div>

                <p class="report-item-reason">
                  “{{ resItem.descricao || 'Correção enviada para análise' }}”
                </p>

                <div class="report-item-footer">
                  <span class="report-item-date">
                    {{ formatDateTime(resItem.data) }}
                  </span>

                  <span
                    v-if="resItem.revisada"
                    class="verdict-mini-badge"
                    :class="`verdict-${getVerdictInfo(resItem.resultado_revisao).tone}`"
                  >
                    <PanelIcon :name="getVerdictInfo(resItem.resultado_revisao).icon" :size="12" />
                    {{ getVerdictInfo(resItem.resultado_revisao).label }}
                  </span>
                  <span v-else class="verdict-mini-badge verdict-pendente">
                    <PanelIcon name="clock" :size="12" />
                    Aguardando análise
                  </span>
                </div>
              </button>
            </li>
          </ul>
        </div>
      </section>

      <!-- COLUNA DIREITA: Comparativo Antes/Depois + Decisão -->
      <section class="detail-column" aria-labelledby="resolutions-detail-heading">
        <button
          type="button"
          class="btn-mobile-back-list"
          @click="backToList"
        >
          <PanelIcon name="arrow-left" :size="16" />
          <span>Voltar à lista</span>
        </button>

        <div v-if="!selectedResolutionItem" class="detail-empty-state">
          <span class="empty-icon" aria-hidden="true">
            <PanelIcon name="check-square" :size="22" />
          </span>
          <h3 id="resolutions-detail-heading" ref="detailHeadingRef" tabindex="-1" class="empty-title">
            Selecione uma resolução na lista
          </h3>
          <p class="empty-desc">
            Escolha um item da lista para comparar as fotos de antes e depois e decidir se a correção é confirmada ou rejeitada.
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

          <div class="detail-header">
            <div class="detail-header-main">
              <h3 id="resolutions-detail-heading" ref="detailHeadingRef" tabindex="-1" class="detail-title">
                {{ formatLocation(selectedResolutionItem) }}
              </h3>
              <div class="detail-header-badges">
                <span
                  class="natureza-pill"
                  :class="getPanelCategoryMeta(selectedResolutionItem.natureza || 'urbana').pillClass"
                >
                  <PanelIcon :name="getPanelCategoryMeta(selectedResolutionItem.natureza || 'urbana').icon" :size="13" />
                  {{ getPanelCategoryMeta(selectedResolutionItem.natureza || 'urbana').label }}
                </span>

                <span
                  v-if="selectedResolutionItem.revisada"
                  class="verdict-mini-badge"
                  :class="`verdict-${getVerdictInfo(selectedResolutionItem.resultado_revisao).tone}`"
                >
                  <PanelIcon :name="getVerdictInfo(selectedResolutionItem.resultado_revisao).icon" :size="12" />
                  {{ getVerdictInfo(selectedResolutionItem.resultado_revisao).label }}
                </span>
                <span v-else class="verdict-mini-badge verdict-pendente">
                  <PanelIcon name="clock" :size="12" />
                  Aguardando análise
                </span>
              </div>
            </div>

            <CopyCodeButton
              :code="selectedResolutionItem.ocorrenciaId || selectedResolutionItem.id"
              label="Copiar código"
              subject="da ocorrência"
            />
          </div>

          <!-- Comparativo ANTES e DEPOIS -->
          <div class="panel-before-after-wrapper">
            <div class="panel-ba-grid">
              <!-- Card ANTES -->
              <div class="panel-ba-card panel-ba-before">
                <div class="panel-ba-header panel-ba-header-before">
                  <span class="ba-label-with-icon">
                    <PanelIcon name="accessibility" :size="15" />
                    <span>Antes · ocorrência registrada</span>
                  </span>
                </div>
                <div class="panel-ba-photo-wrap">
                  <template v-if="selectedResolutionItem.ocorrenciaFotoUrl">
                    <button
                      type="button"
                      class="photo-img-button"
                      :aria-label="`Ampliar foto de antes em ${formatLocation(selectedResolutionItem)}`"
                      @click="openBeforeAfterGallery('before')"
                    >
                      <img
                        :src="selectedResolutionItem.ocorrenciaFotoUrl"
                        :alt="`Antes: problema registrado em ${formatLocation(selectedResolutionItem)}`"
                        class="panel-ba-img"
                      />
                    </button>
                    <button
                      type="button"
                      class="btn-expand-photo"
                      @click="openBeforeAfterGallery('before')"
                    >
                      <PanelIcon name="zoom-in" :size="15" />
                      <span>Ampliar foto de antes</span>
                    </button>
                  </template>
                  <div v-else class="photo-missing">
                    <PanelIcon name="image" :size="18" />
                    <span>Foto de antes não disponível</span>
                  </div>
                </div>
                <div v-if="selectedResolutionItem.ocorrenciaData" class="panel-ba-date-box">
                  <span class="panel-ba-date-label">Data da ocorrência</span>
                  <strong class="panel-ba-date-val tabular-nums">
                    {{ formatDateTime(selectedResolutionItem.ocorrenciaData) }}
                  </strong>
                </div>
                <p class="panel-ba-desc">
                  <strong>Descrição da ocorrência:</strong> {{ selectedResolutionItem.ocorrenciaDescricao || 'Não informada' }}
                </p>
              </div>

              <!-- Card DEPOIS -->
              <div class="panel-ba-card panel-ba-after">
                <div class="panel-ba-header panel-ba-header-after">
                  <span class="ba-label-with-icon">
                    <PanelIcon name="camera" :size="15" />
                    <span>Depois · correção enviada</span>
                  </span>
                </div>
                <div class="panel-ba-photo-wrap">
                  <template v-if="selectedResolutionItem.fotoUrl">
                    <button
                      type="button"
                      class="photo-img-button"
                      :aria-label="`Ampliar foto de depois em ${formatLocation(selectedResolutionItem)}`"
                      @click="openBeforeAfterGallery('after')"
                    >
                      <img
                        :src="selectedResolutionItem.fotoUrl"
                        :alt="`Depois: comprovação da correção em ${formatLocation(selectedResolutionItem)}`"
                        class="panel-ba-img"
                      />
                    </button>
                    <button
                      type="button"
                      class="btn-expand-photo"
                      @click="openBeforeAfterGallery('after')"
                    >
                      <PanelIcon name="zoom-in" :size="15" />
                      <span>Ampliar foto de depois</span>
                    </button>
                  </template>
                  <div v-else class="photo-missing">
                    <PanelIcon name="image" :size="18" />
                    <span>Sem foto da correção</span>
                  </div>
                </div>
                <div class="panel-ba-date-box">
                  <span class="panel-ba-date-label">Data do envio da correção</span>
                  <strong class="panel-ba-date-val tabular-nums">
                    {{ formatDateTime(selectedResolutionItem.data) }}
                  </strong>
                </div>
                <p class="panel-ba-desc">
                  <strong>Descrição da correção:</strong> {{ selectedResolutionItem.descricao || 'Não informada' }}
                </p>
              </div>
            </div>
          </div>

          <!-- Bloco de Decisão -->
          <div class="detail-moderation-box">
            <div
              v-if="selectedResolutionItem.revisada"
              ref="resultBannerRef"
              tabindex="-1"
              class="reviewed-status-banner"
              :class="`banner-${getVerdictInfo(selectedResolutionItem.resultado_revisao).tone}`"
              :role="recentlyDecidedMatches ? 'status' : undefined"
            >
              <div class="banner-title">
                <PanelIcon :name="getVerdictInfo(selectedResolutionItem.resultado_revisao).icon" :size="17" />
                <span>{{ getBannerTitle(selectedResolutionItem.resultado_revisao) }}</span>
              </div>
              <div v-if="selectedResolutionItem.data_revisao" class="banner-meta">
                Analisada em {{ formatDateTime(selectedResolutionItem.data_revisao) }}
                <span v-if="selectedResolutionItem.revisado_por"> por {{ selectedResolutionItem.revisado_por }}</span>
              </div>
              <p class="banner-obs">
                <strong>Observação:</strong>
                {{ selectedResolutionItem.observacao_admin || 'nenhuma observação registrada.' }}
              </p>
            </div>

            <div v-if="selectedResolutionItem.revisada && hasNextPending" class="next-pending-row">
              <button type="button" class="btn-next-pending" @click="goToNextPending">
                <span>Próximo pendente</span>
                <PanelIcon name="arrow-right" :size="15" />
              </button>
              <span class="next-pending-count tabular-nums">{{ nextPendingCountLabel }}</span>
            </div>
            <p
              v-else-if="selectedResolutionItem.revisada && recentlyDecidedMatches"
              class="next-pending-count"
            >
              Não há mais resoluções aguardando análise.
            </p>

            <!-- Disclosure "Alterar a análise" para itens já revisados (F32) -->
            <div v-if="selectedResolutionItem.revisada" class="redecide-disclosure">
              <button
                type="button"
                class="btn-toggle-redecide"
                :aria-expanded="isRedeciding ? 'true' : 'false'"
                aria-controls="resolutions-redecide-panel"
                @click="isRedeciding = !isRedeciding"
              >
                <PanelIcon name="edit" :size="15" />
                <span>{{ isRedeciding ? 'Ocultar alteração de análise' : 'Alterar a análise' }}</span>
                <PanelIcon name="chevron-down" :size="15" :class="{ 'is-rotated': isRedeciding }" />
              </button>

              <div
                v-if="isRedeciding"
                id="resolutions-redecide-panel"
                class="redecide-disclosure-panel"
              >
                <div class="admin-note-field">
                  <label for="resolution-obs-input" class="field-label">
                    Observação da análise (opcional)
                  </label>
                  <textarea
                    id="resolution-obs-input"
                    v-model="resolutionNote"
                    :maxlength="NOTE_MAX"
                    rows="3"
                    placeholder="Ex.: a foto mostra a rampa reparada e livre de obstáculos..."
                    class="field-input note-textarea"
                    aria-describedby="resolution-obs-counter"
                    :disabled="isSubmittingResolutionDecision"
                  ></textarea>
                  <div class="note-field-footer">
                    <span id="resolution-obs-counter" class="note-counter tabular-nums">{{ resolutionNote.length }}/{{ NOTE_MAX }} caracteres</span>
                  </div>
                </div>

                <p v-if="resolutionDecisionError" class="login-error-alert" role="alert">
                  {{ resolutionDecisionError }}
                </p>

                <!-- Confirmação inline unificada: confirmar (F3) ou rejeitar -->
                <div
                  v-if="pendingConfirmMode"
                  class="confirm-inline"
                  :class="pendingConfirmMode === 'approve' ? 'is-approve' : 'is-reject'"
                  role="group"
                  aria-labelledby="resolutions-confirm-title"
                  aria-describedby="resolutions-confirm-summary"
                  @keydown.esc.prevent="cancelConfirm"
                >
                  <p id="resolutions-confirm-title" class="confirm-inline-title">
                    <PanelIcon :name="pendingConfirmMode === 'approve' ? 'mail' : 'alert-triangle'" :size="17" />
                    <span>
                      {{ pendingConfirmMode === 'approve' ? 'Confirmar correção e enviar avisos?' : 'Rejeitar esta correção?' }}
                    </span>
                  </p>
                  <p id="resolutions-confirm-summary" class="confirm-inline-summary">
                    {{ pendingConfirmMode === 'approve' ? approveSummary : rejectSummary }}
                  </p>
                  <p v-if="resolutionNote.trim()" class="confirm-inline-summary">
                    <strong>Observação:</strong> {{ resolutionNote.trim() }}
                  </p>
                  <p class="confirm-inline-hint">
                    <template v-if="pendingConfirmMode === 'approve'">
                      Os e-mails disparados aos cidadãos inscritos não podem ser desfeitos. O status da ocorrência pode ser ajustado depois em “Revisadas”.
                    </template>
                    <template v-else>
                      Se precisar, você poderá alterar esta análise depois, na lista “Revisadas”.
                    </template>
                  </p>
                  <div class="confirm-inline-actions">
                    <button
                      ref="confirmCancelBtnRef"
                      type="button"
                      class="btn-confirm-cancel"
                      :disabled="isSubmittingResolutionDecision"
                      @click="cancelConfirm"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      :class="pendingConfirmMode === 'approve' ? 'btn-confirm-positive' : 'btn-confirm-destructive'"
                      :disabled="isSubmittingResolutionDecision"
                      @click="executePendingConfirm"
                    >
                      <template v-if="isSubmittingResolutionDecision">Salvando...</template>
                      <template v-else-if="pendingConfirmMode === 'approve'">Confirmar e enviar avisos</template>
                      <template v-else>Confirmar rejeição</template>
                    </button>
                  </div>
                </div>

                <div v-else class="decision-actions-stack">
                  <div class="decision-option">
                    <button
                      type="button"
                      class="btn-action btn-action-positive"
                      :disabled="isSubmittingResolutionDecision"
                      aria-describedby="resolution-confirm-desc"
                      @click="requestConfirm('approve')"
                    >
                      Confirmar correção
                    </button>
                    <p id="resolution-confirm-desc" class="decision-option-desc">
                      Publica o antes e depois no mapa e envia avisos por e-mail aos inscritos. Pede confirmação antes de salvar.
                    </p>
                  </div>

                  <div class="decision-option">
                    <button
                      type="button"
                      class="btn-action btn-action-destructive"
                      :disabled="isSubmittingResolutionDecision"
                      aria-describedby="resolution-reject-desc"
                      @click="requestConfirm('reject')"
                    >
                      Rejeitar correção
                    </button>
                    <p id="resolution-reject-desc" class="decision-option-desc">
                      A ocorrência continua aparecendo como não corrigida. Pede confirmação antes de salvar.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Fluxo aberto quando ainda aguardando análise -->
            <template v-else>
              <h4 class="box-section-title">Sua análise</h4>

              <div class="admin-note-field">
                <label for="resolution-obs-input" class="field-label">
                  Observação da análise (opcional)
                </label>
                <textarea
                  id="resolution-obs-input"
                  v-model="resolutionNote"
                  :maxlength="NOTE_MAX"
                  rows="3"
                  placeholder="Ex.: a foto mostra a rampa reparada e livre de obstáculos..."
                  class="field-input note-textarea"
                  aria-describedby="resolution-obs-counter"
                  :disabled="isSubmittingResolutionDecision"
                ></textarea>
                <div class="note-field-footer">
                  <span id="resolution-obs-counter" class="note-counter tabular-nums">{{ resolutionNote.length }}/{{ NOTE_MAX }} caracteres</span>
                </div>
              </div>

              <p v-if="resolutionDecisionError" class="login-error-alert" role="alert">
                {{ resolutionDecisionError }}
              </p>

              <!-- Confirmação inline: confirmar (F3) ou rejeitar -->
              <div
                v-if="pendingConfirmMode"
                class="confirm-inline"
                :class="pendingConfirmMode === 'approve' ? 'is-approve' : 'is-reject'"
                role="group"
                aria-labelledby="resolutions-confirm-title"
                aria-describedby="resolutions-confirm-summary"
                @keydown.esc.prevent="cancelConfirm"
              >
                <p id="resolutions-confirm-title" class="confirm-inline-title">
                  <PanelIcon :name="pendingConfirmMode === 'approve' ? 'mail' : 'alert-triangle'" :size="17" />
                  <span>
                    {{ pendingConfirmMode === 'approve' ? 'Confirmar correção e enviar avisos?' : 'Rejeitar esta correção?' }}
                  </span>
                </p>
                <p id="resolutions-confirm-summary" class="confirm-inline-summary">
                  {{ pendingConfirmMode === 'approve' ? approveSummary : rejectSummary }}
                </p>
                <p v-if="resolutionNote.trim()" class="confirm-inline-summary">
                  <strong>Observação:</strong> {{ resolutionNote.trim() }}
                </p>
                <p class="confirm-inline-hint">
                  <template v-if="pendingConfirmMode === 'approve'">
                    Os e-mails disparados aos cidadãos inscritos não podem ser desfeitos. O status da ocorrência pode ser ajustado depois em “Revisadas”.
                  </template>
                  <template v-else>
                    Se precisar, você poderá alterar esta análise depois, na lista “Revisadas”.
                  </template>
                </p>
                <div class="confirm-inline-actions">
                  <button
                    ref="confirmCancelBtnRef"
                    type="button"
                    class="btn-confirm-cancel"
                    :disabled="isSubmittingResolutionDecision"
                    @click="cancelConfirm"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    :class="pendingConfirmMode === 'approve' ? 'btn-confirm-positive' : 'btn-confirm-destructive'"
                    :disabled="isSubmittingResolutionDecision"
                    @click="executePendingConfirm"
                  >
                    <template v-if="isSubmittingResolutionDecision">Salvando...</template>
                    <template v-else-if="pendingConfirmMode === 'approve'">Confirmar e enviar avisos</template>
                    <template v-else>Confirmar rejeição</template>
                  </button>
                </div>
              </div>

              <div v-else class="decision-actions-stack">
                <div class="decision-option">
                  <button
                    type="button"
                    class="btn-action btn-action-positive"
                    :disabled="isSubmittingResolutionDecision"
                    aria-describedby="resolution-confirm-desc"
                    @click="requestConfirm('approve')"
                  >
                    Confirmar correção
                  </button>
                  <p id="resolution-confirm-desc" class="decision-option-desc">
                    Publica o antes e depois no mapa e envia avisos por e-mail aos inscritos. Pede confirmação antes de salvar.
                  </p>
                </div>

                <div class="decision-option">
                  <button
                    type="button"
                    class="btn-action btn-action-destructive"
                    :disabled="isSubmittingResolutionDecision"
                    aria-describedby="resolution-reject-desc"
                    @click="requestConfirm('reject')"
                  >
                    Rejeitar correção
                  </button>
                  <p id="resolution-reject-desc" class="decision-option-desc">
                    A ocorrência continua aparecendo como não corrigida. Pede confirmação antes de salvar.
                  </p>
                </div>
              </div>
            </template>
          </div>

          <!-- Dados de Localização -->
          <div class="detail-metadata-box detail-metadata-spacer">
            <h4 class="box-section-title">Dados e localização</h4>
            <div class="metadata-grid">
              <div class="meta-item">
                <span class="meta-label">Data do envio da correção</span>
                <span class="meta-value">{{ formatDateTime(selectedResolutionItem.data) }}</span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Cidade / UF</span>
                <span class="meta-value">
                  {{ [selectedResolutionItem.cidade, selectedResolutionItem.estado].filter(Boolean).join(' / ') || 'Não informada' }}
                </span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Logradouro / Bairro</span>
                <span class="meta-value">
                  {{ [selectedResolutionItem.rua, selectedResolutionItem.bairro].filter(Boolean).join(' - ') || 'Não informado' }}
                </span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Localização</span>
                <div class="meta-value meta-coords-row">
                  <button
                    v-if="hasCoords(selectedResolutionItem)"
                    type="button"
                    class="btn-open-multei-map"
                    @click="openMulteiLocationModalFor(selectedResolutionItem)"
                  >
                    <PanelIcon name="map" :size="15" />
                    <span>Abrir local no Multei</span>
                  </button>
                  <details v-if="hasCoords(selectedResolutionItem)" class="coords-details">
                    <summary>Ver coordenadas</summary>
                    <span class="coords-value">{{ formatPanelCoords(selectedResolutionItem.latitude, selectedResolutionItem.longitude) }}</span>
                  </details>
                  <span v-else>Coordenadas não informadas</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { normalizeState } from '~/services/geoService';
import { BRAZIL_STATES, normalizeSearchText } from '~/services/ibgeService';
import {
  fetchResolvedIncidentsForPanel,
  reviewResolvedIncidentInFirebase,
  recalculateAndSyncMulteiStats,
  type ResolvedIncidentPanelItem,
  type ResolutionReviewDecision
} from '~/services/firebaseService';
import {
  useMulteiPanelShared,
  formatPanelDateTime as formatDateTime,
  formatPanelCoords,
  formatPanelUpdatedAt,
  getPanelCategoryMeta,
  hasPanelCoords,
  normalizePanelSearch,
  type PanelLightboxPhoto
} from '~/composables/useMulteiPanelShared';
import PanelIcon, { type PanelIconName } from './PanelIcon.vue';
import CopyCodeButton from './CopyCodeButton.vue';

const props = defineProps<{ active: boolean }>();

const emit = defineEmits<{
  (e: 'pending-count', count: number): void;
  (
    e: 'resolution-reviewed',
    payload: {
      updated: ResolvedIncidentPanelItem;
      decision: ResolutionReviewDecision;
      reviewerLabel: string;
    }
  ): void;
}>();

const route = useRoute();
const router = useRouter();

const {
  userProfile,
  isAdminRole,
  announceSr,
  openPanelLightbox,
  openMulteiLocationModalFor,
  registerDirtyChecker
} = useMulteiPanelShared();

type SubTab = 'pendentes' | 'revisadas';
type DecisionTone = 'positive' | 'destructive' | 'neutral';
type SortMode = 'oldest' | 'newest';

const SUB_TABS: SubTab[] = ['pendentes', 'revisadas'];
const NOTE_MAX = 500;
const MOBILE_QUERY = '(max-width: 960px)';

const rootRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const detailHeadingRef = ref<HTMLElement | null>(null);
const resultBannerRef = ref<HTMLElement | null>(null);
const confirmCancelBtnRef = ref<HTMLButtonElement | null>(null);

const allResolutions = ref<ResolvedIncidentPanelItem[]>([]);
const isLoadingResolutions = ref(false);
const resolutionsLoadError = ref('');
const resolutionActiveTab = ref<SubTab>('pendentes');
const selectedResolutionItem = ref<ResolvedIncidentPanelItem | null>(null);
const pendingDeepLinkItemId = ref('');

// Filtros e ordenação
const resolutionSearchQuery = ref('');
const resolutionFilterEstado = ref('');
const resolutionFilterCidade = ref('');
const resolutionFilterBairro = ref('');
const resolutionFilterVerdict = ref<'' | ResolutionReviewDecision>('');
const resolutionSortBy = ref<SortMode>('oldest');

// F21: rascunhos de observação por item
const noteDrafts = ref<Record<string, string>>({});
const resolutionNote = ref('');
let isHydratingNote = false;

const loadNoteForItem = (item?: ResolvedIncidentPanelItem | null) => {
  isHydratingNote = true;
  if (!item) {
    resolutionNote.value = '';
  } else if (Object.prototype.hasOwnProperty.call(noteDrafts.value, item.id)) {
    resolutionNote.value = noteDrafts.value[item.id] ?? '';
  } else {
    resolutionNote.value = item.observacao_admin || '';
  }
  isHydratingNote = false;
};

watch(resolutionNote, (val) => {
  if (isHydratingNote) return;
  const item = selectedResolutionItem.value;
  if (!item) return;
  const saved = item.observacao_admin || '';
  if (val === saved) {
    if (Object.prototype.hasOwnProperty.call(noteDrafts.value, item.id)) {
      const next = { ...noteDrafts.value };
      delete next[item.id];
      noteDrafts.value = next;
    }
  } else {
    noteDrafts.value = { ...noteDrafts.value, [item.id]: val };
  }
});

const clearNoteDraft = (itemId?: string) => {
  if (!itemId || !Object.prototype.hasOwnProperty.call(noteDrafts.value, itemId)) return;
  const next = { ...noteDrafts.value };
  delete next[itemId];
  noteDrafts.value = next;
};

const isSubmittingResolutionDecision = ref(false);
const resolutionDecisionError = ref('');
const recentlyDecidedId = ref<string | null>(null);
const isRedeciding = ref(false);
const isSelectedItemStale = ref(false);
const staleNoticeMessage = ref('');

// F3: confirmação inline tanto para confirmar (dispara e-mails irreversíveis) quanto para rejeitar
const pendingConfirmMode = ref<'approve' | 'reject' | null>(null);
let confirmReturnFocusEl: HTMLElement | null = null;

const recentlyDecidedMatches = computed(
  () => Boolean(selectedResolutionItem.value && recentlyDecidedId.value === selectedResolutionItem.value.id)
);

const hasDirtyEditsFor = (item?: ResolvedIncidentPanelItem | null): boolean => {
  if (!item) return false;
  return Boolean(Object.prototype.hasOwnProperty.call(noteDrafts.value, item.id) || pendingConfirmMode.value);
};

const hasAnyDirtyState = computed(
  () => Object.keys(noteDrafts.value).length > 0 || Boolean(pendingConfirmMode.value)
);

const scopeLabel = computed(() => {
  if (isAdminRole.value) return '';
  const cidade = userProfile.value?.cidade || '';
  const estado = userProfile.value?.estado || '';
  if (cidade) return estado ? `${cidade}/${estado}` : cidade;
  return '';
});

// F15: ao trocar UF, limpa a cidade
const handleResolutionEstadoFilterChange = () => {
  resolutionFilterCidade.value = '';
  resolutionFilterBairro.value = '';
};

const clearResolutionFilters = () => {
  resolutionSearchQuery.value = '';
  resolutionFilterEstado.value = '';
  resolutionFilterCidade.value = '';
  resolutionFilterBairro.value = '';
  resolutionFilterVerdict.value = '';
};

const hasActiveResolutionFilters = computed(() =>
  Boolean(
    resolutionSearchQuery.value.trim() ||
      (isAdminRole.value && (resolutionFilterEstado.value || resolutionFilterCidade.value.trim())) ||
      resolutionFilterBairro.value.trim() ||
      (resolutionActiveTab.value === 'revisadas' && resolutionFilterVerdict.value)
  )
);

const scopedResolutions = computed(() => {
  if (isAdminRole.value) return allResolutions.value;
  const partnerCity = normalizeSearchText(userProfile.value?.cidade || '');
  const partnerUf = (normalizeState(userProfile.value?.estado || '') || userProfile.value?.estado || '')
    .trim()
    .toUpperCase();

  return allResolutions.value.filter((item) => {
    if (partnerCity && normalizeSearchText(item.cidade) !== partnerCity) return false;
    if (partnerUf) {
      const itemUf = (normalizeState(item.estado || '') || item.estado || '').trim().toUpperCase();
      if (itemUf && itemUf !== partnerUf) return false;
    }
    return true;
  });
});

const availableResolutionBairros = computed(() => {
  const targetUf = isAdminRole.value ? resolutionFilterEstado.value.trim().toUpperCase() : '';
  const targetCity = isAdminRole.value ? normalizeSearchText(resolutionFilterCidade.value) : '';
  const set = new Set<string>();

  for (const item of scopedResolutions.value) {
    const itemUf = (normalizeState(item.estado || '') || item.estado || '').trim().toUpperCase();
    if (targetUf && itemUf !== targetUf) continue;
    if (targetCity && normalizeSearchText(item.cidade) !== targetCity) continue;
    const b = (item.bairro || '').trim();
    if (b) set.add(b);
  }

  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
});

const parseResolutionTime = (item: ResolvedIncidentPanelItem): number => {
  const ts = new Date(item.data || '').getTime();
  return Number.isFinite(ts) ? ts : 0;
};

const sortResolutions = (items: ResolvedIncidentPanelItem[]): ResolvedIncidentPanelItem[] => {
  const copy = [...items];
  copy.sort((a, b) =>
    resolutionSortBy.value === 'newest'
      ? parseResolutionTime(b) - parseResolutionTime(a)
      : parseResolutionTime(a) - parseResolutionTime(b)
  );
  return copy;
};

const baseFilteredResolutions = computed(() => {
  const query = normalizePanelSearch(resolutionSearchQuery.value);
  const targetUf = isAdminRole.value ? resolutionFilterEstado.value.trim().toUpperCase() : '';
  const targetCity = isAdminRole.value ? normalizeSearchText(resolutionFilterCidade.value) : '';
  const targetBairro = normalizeSearchText(resolutionFilterBairro.value);

  return scopedResolutions.value.filter((item) => {
    if (query) {
      const haystack = normalizePanelSearch(
        [
          item.id,
          item.ocorrenciaId,
          item.rua,
          item.bairro,
          item.cidade,
          item.descricao,
          item.ocorrenciaDescricao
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
    if (targetCity && normalizeSearchText(item.cidade) !== targetCity) return false;
    if (targetBairro && !normalizeSearchText(item.bairro).includes(targetBairro)) return false;
    return true;
  });
});

const pendingResolutionItems = computed(() =>
  sortResolutions(baseFilteredResolutions.value.filter((item) => !item.revisada))
);

const reviewedResolutionItems = computed(() => {
  const targetVerdict = resolutionFilterVerdict.value;
  return sortResolutions(
    baseFilteredResolutions.value.filter((item) => {
      if (!item.revisada) return false;
      if (targetVerdict && item.resultado_revisao !== targetVerdict) return false;
      return true;
    })
  );
});

const filteredResolutionItems = computed(() =>
  resolutionActiveTab.value === 'pendentes'
    ? pendingResolutionItems.value
    : reviewedResolutionItems.value
);

// F19: badge da aba principal reflete o total pendente do escopo sem filtros ativos
const totalUnfilteredPendingCount = computed(
  () => scopedResolutions.value.filter((item) => !item.revisada).length
);

const isRecentlyDecided = (item?: ResolvedIncidentPanelItem | null) =>
  Boolean(item && recentlyDecidedId.value && item.id === recentlyDecidedId.value);

watch(
  () => selectedResolutionItem.value?.id,
  () => {
    pendingConfirmMode.value = null;
    isRedeciding.value = false;
    isSelectedItemStale.value = false;
    staleNoticeMessage.value = '';
  }
);

watch(filteredResolutionItems, (list) => {
  if (pendingDeepLinkItemId.value && scopedResolutions.value.length > 0) {
    const match = scopedResolutions.value.find(
      (i) => i.ocorrenciaId === pendingDeepLinkItemId.value || i.id === pendingDeepLinkItemId.value
    );
    pendingDeepLinkItemId.value = '';
    if (match) {
      resolutionActiveTab.value = match.revisada ? 'revisadas' : 'pendentes';
      selectedResolutionItem.value = match;
      loadNoteForItem(match);
      return;
    }
  }
  if (!selectedResolutionItem.value) {
    selectedResolutionItem.value = list[0] || null;
    loadNoteForItem(selectedResolutionItem.value);
    return;
  }
  if (isRecentlyDecided(selectedResolutionItem.value)) {
    const fresh = allResolutions.value.find((i) => i.id === selectedResolutionItem.value?.id);
    if (fresh && fresh !== selectedResolutionItem.value) selectedResolutionItem.value = fresh;
    return;
  }
  if (isSelectedItemStale.value || hasDirtyEditsFor(selectedResolutionItem.value)) {
    return;
  }
  const stillExists = list.some((i) => i.id === selectedResolutionItem.value?.id);
  if (!stillExists) {
    selectedResolutionItem.value = list[0] || null;
    loadNoteForItem(selectedResolutionItem.value);
  }
});

// Sincronização leve com URL quando ativa (F35)
const syncQueryWithSelection = () => {
  if (!props.active) return;
  const targetStatus = resolutionActiveTab.value;
  const targetItem = selectedResolutionItem.value?.id || '';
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
    resolutionActiveTab.value = qStatus;
  }
  const qItem = String(route.query.item || '').trim();
  if (qItem && selectedResolutionItem.value?.id !== qItem && selectedResolutionItem.value?.ocorrenciaId !== qItem) {
    const found = scopedResolutions.value.find((i) => i.ocorrenciaId === qItem || i.id === qItem);
    if (found) {
      resolutionActiveTab.value = found.revisada ? 'revisadas' : 'pendentes';
      selectedResolutionItem.value = found;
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

watch([resolutionActiveTab, () => selectedResolutionItem.value?.id], () => {
  syncQueryWithSelection();
});

const lastUpdatedAt = ref<number | null>(null);
const lastUpdatedLabel = computed(() => formatPanelUpdatedAt(lastUpdatedAt.value));

const dismissStaleAndSync = () => {
  isSelectedItemStale.value = false;
  staleNoticeMessage.value = '';
  const current = selectedResolutionItem.value;
  if (current) {
    clearNoteDraft(current.id);
    const fresh = allResolutions.value.find((i) => i.id === current.id);
    if (fresh && Boolean(fresh.revisada) === (resolutionActiveTab.value === 'revisadas')) {
      selectedResolutionItem.value = fresh;
      loadNoteForItem(fresh);
      return;
    }
  }
  selectedResolutionItem.value = filteredResolutionItems.value[0] || null;
  loadNoteForItem(selectedResolutionItem.value);
};

// F41/F42: galeria Antes/Depois no lightbox com alt contextual
const openBeforeAfterGallery = (target: 'before' | 'after') => {
  const item = selectedResolutionItem.value;
  if (!item) return;
  const where = formatLocation(item);
  const gallery: PanelLightboxPhoto[] = [];
  let targetIndex = 0;
  if (item.ocorrenciaFotoUrl) {
    gallery.push({
      url: item.ocorrenciaFotoUrl,
      alt: `Antes: problema registrado em ${where}`,
      caption: `Antes · ${where}`
    });
  }
  if (item.fotoUrl) {
    if (target === 'after') targetIndex = gallery.length;
    gallery.push({
      url: item.fotoUrl,
      alt: `Depois: comprovação da correção em ${where}`,
      caption: `Depois · ${where}`
    });
  }
  if (gallery.length === 0) return;
  openPanelLightbox(gallery, targetIndex);
};

let hasResyncedStats = false;

const loadResolutions = async (options?: { silent?: boolean } | Event) => {
  if (!userProfile.value) return;
  const isSilent = Boolean(
    options &&
      typeof options === 'object' &&
      'silent' in options &&
      options.silent &&
      allResolutions.value.length > 0
  );
  if (!isSilent) {
    isLoadingResolutions.value = true;
    resolutionsLoadError.value = '';
    resolutionDecisionError.value = '';
  }
  try {
    const items = await fetchResolvedIncidentsForPanel({
      cidade: isAdminRole.value ? undefined : userProfile.value.cidade,
      estado: isAdminRole.value ? undefined : userProfile.value.estado
    });
    allResolutions.value = items;
    resolutionsLoadError.value = '';
    lastUpdatedAt.value = Date.now();

    if (isAdminRole.value && !hasResyncedStats) {
      hasResyncedStats = true;
      void recalculateAndSyncMulteiStats(true).catch(() => {});
    }

    if (pendingDeepLinkItemId.value) {
      const match = scopedResolutions.value.find(
        (i) => i.ocorrenciaId === pendingDeepLinkItemId.value || i.id === pendingDeepLinkItemId.value
      );
      pendingDeepLinkItemId.value = '';
      if (match) {
        resolutionActiveTab.value = match.revisada ? 'revisadas' : 'pendentes';
        selectedResolutionItem.value = match;
        loadNoteForItem(match);
        return;
      }
    }

    const currentList =
      resolutionActiveTab.value === 'pendentes'
        ? pendingResolutionItems.value
        : reviewedResolutionItems.value;

    if (selectedResolutionItem.value) {
      const updatedSelected = items.find((i) => i.id === selectedResolutionItem.value?.id);
      const matchesTab =
        updatedSelected &&
        (Boolean(updatedSelected.revisada) === (resolutionActiveTab.value === 'revisadas') ||
          isRecentlyDecided(updatedSelected));
      if (matchesTab && updatedSelected) {
        selectedResolutionItem.value = updatedSelected;
        if (!isSilent && !hasDirtyEditsFor(updatedSelected)) {
          loadNoteForItem(updatedSelected);
        }
        return;
      }
      if (isSilent && hasDirtyEditsFor(selectedResolutionItem.value)) {
        isSelectedItemStale.value = true;
        staleNoticeMessage.value = updatedSelected
          ? 'Esta resolução foi analisada em outra sessão enquanto você escrevia. Seu rascunho foi mantido abaixo.'
          : 'Esta resolução saiu da lista em outra sessão enquanto você escrevia. Seu rascunho foi mantido abaixo.';
        return;
      }
    }
    recentlyDecidedId.value = null;
    selectedResolutionItem.value = currentList[0] || null;
    loadNoteForItem(selectedResolutionItem.value);
  } catch (err) {
    console.warn('[painel] Erro ao carregar resoluções:', err);
    if (!isSilent || allResolutions.value.length === 0) {
      resolutionsLoadError.value =
        'Não foi possível carregar as resoluções enviadas. Verifique sua conexão e tente novamente.';
    }
  } finally {
    if (!isSilent) {
      isLoadingResolutions.value = false;
    }
  }
};

const resetTransientDecisionState = () => {
  resolutionDecisionError.value = '';
  recentlyDecidedId.value = null;
  pendingConfirmMode.value = null;
  isRedeciding.value = false;
  isSelectedItemStale.value = false;
  staleNoticeMessage.value = '';
};

const selectResolutionTab = (tab: SubTab) => {
  resolutionActiveTab.value = tab;
  if (tab === 'pendentes') resolutionFilterVerdict.value = '';
  resetTransientDecisionState();
  const list =
    tab === 'pendentes' ? pendingResolutionItems.value : reviewedResolutionItems.value;
  selectedResolutionItem.value = list[0] || null;
  loadNoteForItem(selectedResolutionItem.value);
};

const onSubTabKeydown = (event: KeyboardEvent) => {
  const currentIdx = SUB_TABS.indexOf(resolutionActiveTab.value);
  let nextIdx = -1;
  if (event.key === 'ArrowRight') nextIdx = (currentIdx + 1) % SUB_TABS.length;
  else if (event.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + SUB_TABS.length) % SUB_TABS.length;
  else if (event.key === 'Home') nextIdx = 0;
  else if (event.key === 'End') nextIdx = SUB_TABS.length - 1;
  if (nextIdx < 0) return;
  event.preventDefault();
  const nextTab = SUB_TABS[nextIdx] as SubTab;
  if (nextTab !== resolutionActiveTab.value) selectResolutionTab(nextTab);
  void nextTick(() => {
    document.getElementById(`resolutions-subtab-${nextTab}`)?.focus();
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
  const targetId = selectedResolutionItem.value?.id || '';
  mobileDetailOpen.value = false;
  await nextTick();
  let target: HTMLElement | null = null;
  if (targetId && rootRef.value) {
    const buttons = Array.from(rootRef.value.querySelectorAll<HTMLElement>('[data-item-id]'));
    target = buttons.find((btn) => btn.dataset.itemId === targetId) || null;
  }
  (target || document.getElementById(`resolutions-subtab-${resolutionActiveTab.value}`))?.focus();
};

const selectResolutionIncident = (item: ResolvedIncidentPanelItem, opts?: { openDetail?: boolean }) => {
  if (selectedResolutionItem.value?.id !== item.id) {
    resetTransientDecisionState();
  }
  selectedResolutionItem.value = item;
  loadNoteForItem(item);
  resolutionDecisionError.value = '';
  if (opts?.openDetail) void openMobileDetail();
};

const getVerdictInfo = (
  decision?: ResolutionReviewDecision | ''
): { tone: DecisionTone; icon: PanelIconName; label: string } => {
  if (decision === 'procedente') return { tone: 'positive', icon: 'check-circle', label: 'Correção confirmada' };
  if (decision === 'improcedente') return { tone: 'destructive', icon: 'ban', label: 'Correção rejeitada' };
  return { tone: 'neutral', icon: 'clock', label: 'Aguardando análise' };
};

const getBannerTitle = (decision?: ResolutionReviewDecision | '') =>
  decision === 'procedente'
    ? 'Correção confirmada: a ocorrência aparece como corrigida no mapa, com as fotos de antes e depois.'
    : 'Correção rejeitada: a ocorrência continua aparecendo como não corrigida.';

const formatLocation = (item: ResolvedIncidentPanelItem) => {
  const cityState = [item.cidade, item.estado].filter(Boolean).join('/');
  const streetPart = [item.rua, item.bairro].filter(Boolean).join(' - ');
  if (streetPart && cityState) return `${streetPart} (${cityState})`;
  return streetPart || cityState || 'Local sem endereço informado';
};

const hasCoords = (item: ResolvedIncidentPanelItem) =>
  hasPanelCoords(item.latitude, item.longitude);

const approveSummary = computed(() => {
  const item = selectedResolutionItem.value;
  if (!item) return '';
  return `Ao confirmar a correção em ${formatLocation(item)}, a foto de “depois” ficará pública no mapa e avisos irreversíveis por e-mail serão enviados aos cidadãos inscritos em “Me avise quando resolver”.`;
});

const rejectSummary = computed(() => {
  const item = selectedResolutionItem.value;
  if (!item) return '';
  return `A correção enviada para ${formatLocation(item)} será rejeitada e a ocorrência continuará aparecendo como não corrigida no mapa.`;
});

const hasNextPending = computed(() =>
  pendingResolutionItems.value.some((i) => i.id !== selectedResolutionItem.value?.id)
);

const nextPendingCountLabel = computed(() => {
  const count = pendingResolutionItems.value.filter((i) => i.id !== selectedResolutionItem.value?.id).length;
  return count === 1 ? '1 resolução aguardando análise' : `${count} resoluções aguardando análise`;
});

const goToNextPending = async () => {
  const next = pendingResolutionItems.value.find((i) => i.id !== selectedResolutionItem.value?.id);
  if (!next) return;
  resetTransientDecisionState();
  resolutionActiveTab.value = 'pendentes';
  selectedResolutionItem.value = next;
  loadNoteForItem(next);
  await focusDetailHeading();
};

const requestConfirm = async (mode: 'approve' | 'reject') => {
  confirmReturnFocusEl = (document.activeElement as HTMLElement | null) || null;
  resolutionDecisionError.value = '';
  pendingConfirmMode.value = mode;
  await nextTick();
  confirmCancelBtnRef.value?.focus();
};

const cancelConfirm = async () => {
  pendingConfirmMode.value = null;
  await nextTick();
  const el = confirmReturnFocusEl;
  confirmReturnFocusEl = null;
  if (el && el.isConnected) el.focus();
};

const executePendingConfirm = async () => {
  const mode = pendingConfirmMode.value;
  if (!mode) return;
  const ok = await handleResolutionReviewDecision(mode === 'approve' ? 'procedente' : 'improcedente');
  if (ok) {
    pendingConfirmMode.value = null;
    confirmReturnFocusEl = null;
  }
};

const handleResolutionReviewDecision = async (decision: ResolutionReviewDecision): Promise<boolean> => {
  if (!selectedResolutionItem.value || isSubmittingResolutionDecision.value) return false;
  isSubmittingResolutionDecision.value = true;
  resolutionDecisionError.value = '';

  try {
    const reviewerLabel = userProfile.value?.nomeCompleto
      ? `${userProfile.value.nomeCompleto}${userProfile.value.cidade ? ` (${userProfile.value.cidade})` : ''}`
      : userProfile.value?.email || '';

    const updated = await reviewResolvedIncidentInFirebase({
      item: selectedResolutionItem.value,
      decision,
      observacaoAdmin: resolutionNote.value.slice(0, NOTE_MAX),
      reviewerEmail: reviewerLabel
    });

    clearNoteDraft(updated.id);
    recentlyDecidedId.value = updated.id;

    const idx = allResolutions.value.findIndex((i) => i.id === updated.id);
    if (idx !== -1) {
      allResolutions.value[idx] = {
        ...allResolutions.value[idx],
        ...updated
      };
    }

    emit('resolution-reviewed', { updated, decision, reviewerLabel });

    const msg =
      decision === 'procedente'
        ? 'Correção confirmada. A ocorrência agora aparece como corrigida no mapa.'
        : 'Correção rejeitada. A ocorrência continua aparecendo como não corrigida.';
    announceSr(msg);

    selectedResolutionItem.value = (idx !== -1 ? allResolutions.value[idx] : null) || updated;
    loadNoteForItem(selectedResolutionItem.value);
    pendingConfirmMode.value = null;
    isRedeciding.value = false;
    isSelectedItemStale.value = false;
    staleNoticeMessage.value = '';
    await nextTick();
    resultBannerRef.value?.focus();
    return true;
  } catch (err) {
    console.warn('[painel] Erro ao salvar análise de resolução:', err);
    resolutionDecisionError.value =
      'Não foi possível salvar a análise. Verifique sua conexão e tente novamente.';
    return false;
  } finally {
    isSubmittingResolutionDecision.value = false;
  }
};

watch(
  totalUnfilteredPendingCount,
  (count) => emit('pending-count', count),
  { immediate: true }
);

const ensureLoaded = async () => {
  if (allResolutions.value.length === 0) {
    await loadResolutions();
  }
};

let liveResolutionsDebounceTimer: ReturnType<typeof setTimeout> | null = null;

const scheduleSilentRefresh = () => {
  if (!userProfile.value) return;
  if (liveResolutionsDebounceTimer) clearTimeout(liveResolutionsDebounceTimer);
  liveResolutionsDebounceTimer = setTimeout(() => {
    liveResolutionsDebounceTimer = null;
    void loadResolutions({ silent: true });
  }, 350);
};

// Busca tanto em pendentes quanto em revisadas (necessário para F33)
const focusIncident = async (ocorrenciaId?: string) => {
  resetTransientDecisionState();
  await loadResolutions({ silent: true });
  if (ocorrenciaId) {
    const match = scopedResolutions.value.find(
      (i) => i.ocorrenciaId === ocorrenciaId || i.id === ocorrenciaId
    );
    if (match) {
      resolutionActiveTab.value = match.revisada ? 'revisadas' : 'pendentes';
      if (!filteredResolutionItems.value.some((i) => i.id === match.id)) {
        clearResolutionFilters();
      }
      selectResolutionIncident(match, { openDetail: true });
      await focusDetailHeading();
      return;
    }
  }
  resolutionActiveTab.value = 'pendentes';
  if (pendingResolutionItems.value[0]) {
    selectResolutionIncident(pendingResolutionItems.value[0], { openDetail: true });
  }
};

// Atalhos globais do painel (/, J, K, N)
const focusSearch = () => {
  searchInputRef.value?.focus();
  searchInputRef.value?.select?.();
};

const selectAdjacent = (delta: 1 | -1) => {
  const list = filteredResolutionItems.value;
  if (list.length === 0) return;
  const idx = selectedResolutionItem.value
    ? list.findIndex((i) => i.id === selectedResolutionItem.value?.id)
    : -1;
  const nextIdx = idx < 0 ? 0 : Math.min(list.length - 1, Math.max(0, idx + delta));
  const next = list[nextIdx];
  if (next) selectResolutionIncident(next);
};

const selectNextPending = () => {
  void goToNextPending();
};

const clearSelection = () => {
  selectedResolutionItem.value = null;
  mobileDetailOpen.value = false;
  resetTransientDecisionState();
};

const resetState = () => {
  allResolutions.value = [];
  selectedResolutionItem.value = null;
  noteDrafts.value = {};
  resolutionNote.value = '';
  resolutionsLoadError.value = '';
  mobileDetailOpen.value = false;
  lastUpdatedAt.value = null;
  resetTransientDecisionState();
};

const unregisterDirty = registerDirtyChecker?.('resolutions', () => hasAnyDirtyState.value);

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
  if (liveResolutionsDebounceTimer) {
    clearTimeout(liveResolutionsDebounceTimer);
    liveResolutionsDebounceTimer = null;
  }
  mobileMql?.removeEventListener?.('change', handleMobileChange);
  mobileMql = null;
});

defineExpose({
  refresh: loadResolutions,
  ensureLoaded,
  scheduleSilentRefresh,
  focusIncident,
  focusSearch,
  selectAdjacent,
  selectNextPending,
  clearSelection,
  clearFilters: clearResolutionFilters,
  resetState
});
</script>

<style scoped>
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

/* Antes e depois */
.panel-before-after-wrapper {
  margin-bottom: 1.35rem;
}

.panel-ba-after {
  border-color: var(--pp-green-border);
}

.panel-ba-header {
  margin-bottom: 0;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.ba-label-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.panel-ba-photo-wrap {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--pp-border);
  background: #0f172a;
}

.panel-ba-photo-wrap .photo-missing {
  background: var(--pp-surface-alt);
  border: none;
  border-radius: 0;
  height: 220px;
}

.panel-ba-img {
  width: 100%;
  max-height: 320px;
  object-fit: contain;
  display: block;
}

.panel-ba-date-box {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.panel-ba-date-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.panel-ba-date-val {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--pp-text-primary);
}

.panel-ba-desc {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.45;
  color: var(--pp-text-primary);
  overflow-wrap: anywhere;
}

/* Confirmação inline */
.confirm-inline {
  padding: 1rem 1.1rem;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.confirm-inline.is-approve {
  border: 1.5px solid var(--pp-amber-border);
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
}

.confirm-inline.is-reject {
  border: 1.5px solid var(--pp-red-border);
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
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
.btn-confirm-positive,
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

.btn-confirm-positive {
  border: 1.5px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.btn-confirm-positive:hover:not(:disabled) {
  background: var(--pp-accent-hover);
  border-color: var(--pp-accent-hover);
}

.btn-confirm-destructive {
  border: 1.5px solid var(--pp-danger-solid);
  background: var(--pp-danger-solid);
  color: var(--pp-danger-solid-text);
}

.btn-confirm-destructive:hover:not(:disabled) {
  background: var(--pp-danger-solid-hover);
  border-color: var(--pp-danger-solid-hover);
}

.btn-confirm-cancel:disabled,
.btn-confirm-positive:disabled,
.btn-confirm-destructive:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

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
  justify-content: flex-end;
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

.detail-metadata-spacer {
  margin-top: 1.35rem;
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

@media (max-width: 960px) {
  .header-refresh-group {
    align-items: flex-start;
  }

  .moderation-tab-root.is-mobile-detail-open .occurrences-filter-bar {
    display: none;
  }
}
</style>
