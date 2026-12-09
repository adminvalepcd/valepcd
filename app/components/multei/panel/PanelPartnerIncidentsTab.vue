<template>
  <section
    v-show="active"
    class="partner-denuncias-section"
    :class="{ 'is-mobile': isMobile, 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    aria-labelledby="incidents-heading"
  >
    <!-- ABA: OCORRÊNCIAS DA CIDADE (Parcerias: cidade cadastrada + Ao meu redor 5 km; Admin: todas) -->
    <header class="panel-header partner-panel-header">
      <div class="partner-header-text">
        <h2 id="incidents-heading" class="panel-main-title">
          <template v-if="isAdminRole">Ocorrências</template>
          <template v-else>Ocorrências da cidade</template>
          <template v-if="!isAdminRole && userProfile?.cidade"> · {{ userProfile.cidade }}</template>
        </h2>
        <p class="panel-main-subtitle">
          <template v-if="partnerNearMeCenter">
            Exibindo ocorrências num raio de <strong>5 km da sua localização</strong>
            <span v-if="!isAdminRole && userProfile?.cidade"> em <strong>{{ userProfile.cidade }}</strong></span>.
          </template>
          <template v-else-if="!isAdminRole && userProfile?.cidade">
            Ocorrências registradas pela população em <strong>{{ partnerCityLabel }}</strong>. Use os pontos críticos para orientar a fiscalização e informe à população as correções de mobilidade urbana.
          </template>
          <template v-else>
            Filtre por busca, estado, cidade, bairro, tipo e período, ou use “Ao meu redor” para ver ocorrências num raio de 5 km.
          </template>
        </p>
      </div>

      <div class="users-header-actions partner-header-actions">
        <div class="scope-toggle" role="group" aria-label="Área das ocorrências">
          <button
            type="button"
            class="scope-btn"
            :class="{ 'is-active': !partnerNearMeCenter }"
            :aria-pressed="!partnerNearMeCenter"
            :disabled="isLocatingPartnerGps || isLoadingPartnerIncidents"
            @click="clearPartnerAroundMe"
          >
            <PanelIcon name="building" :size="15" />
            <span v-if="isAdminRole">Todas</span>
            <span v-else>Cidade</span>
          </button>
          <button
            type="button"
            class="scope-btn"
            :class="{ 'is-active': Boolean(partnerNearMeCenter) }"
            :aria-pressed="Boolean(partnerNearMeCenter)"
            :disabled="isLocatingPartnerGps || isLoadingPartnerIncidents"
            @click="handlePartnerAroundMe"
          >
            <PanelIcon name="locate" :size="15" />
            <span v-if="isLocatingPartnerGps">Obtendo localização...</span>
            <span v-else>Ao meu redor (5 km)</span>
          </button>
        </div>

        <div class="refresh-group">
          <button
            type="button"
            class="btn-refresh-list"
            :disabled="isLoadingPartnerIncidents"
            @click="loadPartnerDenuncias"
          >
            <PanelIcon name="refresh" :size="15" />
            <span v-if="isLoadingPartnerIncidents">Atualizando...</span>
            <span v-else>Atualizar</span>
          </button>
          <span v-if="lastUpdatedLabel" class="last-updated tabular-nums">{{ lastUpdatedLabel }}</span>
        </div>
      </div>
    </header>

    <p v-if="partnerGpsError" class="login-error-alert partner-gps-alert" role="alert">
      {{ partnerGpsError }}
    </p>

    <div v-if="partnerLoadError" class="panel-load-error-banner" role="alert">
      <div class="panel-load-error-copy">
        <PanelIcon name="alert-triangle" :size="20" />
        <div>
          <strong>Erro ao carregar ocorrências</strong>
          <p>{{ partnerLoadError }}</p>
        </div>
      </div>
      <button type="button" class="btn-retry-load" :disabled="isLoadingPartnerIncidents" @click="loadPartnerDenuncias">
        <PanelIcon name="refresh" :size="15" />
        <span>Tentar novamente</span>
      </button>
    </div>

    <!-- F18: resumo, filtros e seletor de visão são ocultados no mobile quando o detalhe está aberto -->
    <div class="partner-mobile-chrome">
      <!-- Resumo da cidade (F45: subtítulo de escopo + quebra mobilidade/trânsito) -->
      <PartnerCitySummary
        :incidents="summaryIncidents"
        :title="summaryTitle"
        :period-label="denunciaFilterPeriodo ? periodLabel : ''"
        scope-note="não muda ao filtrar busca, bairro ou tipo"
        :app-installs="isAdminRole ? panelStatsAppInstalls : null"
      />

      <!-- Filtros -->
      <section class="occurrences-filter-bar" aria-labelledby="partner-filters-heading">
        <h3 id="partner-filters-heading" class="sr-only">Filtros das ocorrências</h3>
        <div class="partner-filter-grid">
          <!-- Busca por código, rua ou descrição (F13) -->
          <div class="form-field filter-field">
            <label for="filter-denuncia-search" class="field-label">Buscar por código, rua ou descrição</label>
            <div class="bairro-search-wrap">
              <input
                id="filter-denuncia-search"
                ref="searchInputRef"
                v-model="denunciaSearchQuery"
                type="search"
                placeholder="Código, rua, bairro ou descrição"
                class="field-input filter-input-with-clear"
              />
              <button
                v-if="denunciaSearchQuery"
                type="button"
                class="btn-inline-clear"
                aria-label="Limpar busca"
                @click="denunciaSearchQuery = ''"
              >
                <PanelIcon name="close" :size="15" />
              </button>
            </div>
          </div>

          <!-- Estado (UF) - Exclusivo Admin -->
          <div v-if="isAdminRole" class="form-field filter-field">
            <label for="filter-denuncia-estado" class="field-label">Estado (UF)</label>
            <select
              id="filter-denuncia-estado"
              v-model="denunciaFilterEstado"
              class="field-input filter-select"
              @change="handleDenunciaEstadoFilterChange"
            >
              <option value="">Todos os estados</option>
              <option v-for="uf in BRAZIL_STATES" :key="uf" :value="uf">
                {{ uf }}
              </option>
            </select>
          </div>

          <!-- Cidade (busca IBGE, limpa ao trocar UF — F15) - Exclusivo Admin -->
          <div v-if="isAdminRole" class="form-field filter-field">
            <label for="filter-denuncia-cidade" class="field-label">
              Cidade <template v-if="denunciaFilterEstado">({{ denunciaFilterEstado }})</template>
            </label>
            <MulteiCitySearchField
              v-model="denunciaFilterCidade"
              :uf="denunciaFilterEstado"
              input-id="filter-denuncia-cidade"
              :allow-clear="true"
            />
          </div>

          <!-- Bairro -->
          <div class="form-field filter-field">
            <label for="filter-denuncia-bairro" class="field-label">Bairro</label>
            <div class="bairro-search-wrap">
              <input
                id="filter-denuncia-bairro"
                v-model="denunciaFilterBairro"
                type="text"
                list="denuncia-bairros-datalist"
                placeholder="Todos os bairros"
                autocomplete="off"
                class="field-input filter-input-with-clear"
              />
              <button
                v-if="denunciaFilterBairro"
                type="button"
                class="btn-inline-clear"
                aria-label="Limpar filtro de bairro"
                @click="denunciaFilterBairro = ''"
              >
                <PanelIcon name="close" :size="15" />
              </button>
              <datalist id="denuncia-bairros-datalist">
                <option v-for="b in availableDenunciaBairros" :key="b" :value="b" />
              </datalist>
            </div>
          </div>

          <!-- Tipo de ocorrência (única fonte de verdade, também usada em Pontos críticos — F16) -->
          <div class="form-field filter-field">
            <label for="filter-denuncia-natureza" class="field-label">Tipo de ocorrência</label>
            <select
              id="filter-denuncia-natureza"
              v-model="denunciaFilterNatureza"
              class="field-input filter-select"
            >
              <option value="">Todos os tipos</option>
              <option value="transito">Infração de trânsito</option>
              <option value="urbana">Mobilidade urbana</option>
            </select>
          </div>

          <!-- Período -->
          <div class="form-field filter-field">
            <label for="filter-denuncia-periodo" class="field-label">Período</label>
            <select
              id="filter-denuncia-periodo"
              v-model="denunciaFilterPeriodo"
              class="field-input filter-select"
            >
              <option v-for="opt in PERIOD_OPTIONS" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <!-- Ordenação (oculta na visão Pontos críticos — F16) -->
          <div v-if="viewMode !== 'pontos'" class="form-field filter-field">
            <label for="filter-denuncia-ordem" class="field-label">Ordenar por</label>
            <select
              id="filter-denuncia-ordem"
              v-model="denunciaSortBy"
              class="field-input filter-select"
            >
              <option value="recentes">Mais recentes</option>
              <option value="antigas">Mais antigas</option>
              <option v-if="partnerNearMeCenter" value="proximas">Mais próximas</option>
              <option v-if="hasReportCounts" value="reportadas">Mais reportadas</option>
            </select>
          </div>
        </div>

        <div class="filter-bar-footer">
          <span id="partner-filter-summary" class="filter-active-summary">
            Exibindo <strong>{{ baseFilteredPartnerIncidents.length }}</strong> de
            <strong>{{ partnerScopedIncidents.length }}</strong>
            {{ partnerScopedIncidents.length === 1 ? 'ocorrência' : 'ocorrências' }}
          </span>

          <span v-if="criticalPointFilter" class="cp-filter-chip">
            <span>
              <template v-if="criticalPointFilter.groupBy === 'rua'">Rua:</template>
              <template v-else>Bairro:</template>
              <strong>{{ criticalPointFilter.label }}</strong>
            </span>
            <button
              type="button"
              class="cp-filter-chip-remove"
              :aria-label="`Remover filtro do ponto crítico ${criticalPointFilter.label}`"
              @click="clearCriticalPointFilter"
            >
              <PanelIcon name="close" :size="14" />
            </button>
          </span>

          <div class="filter-footer-actions">
            <button
              type="button"
              class="btn-clear-all-filters"
              :disabled="baseFilteredPartnerIncidents.length === 0"
              aria-describedby="partner-filter-summary"
              @click="exportOccurrencesCsv"
            >
              <PanelIcon name="download" :size="14" />
              <span>Exportar CSV</span>
            </button>
            <button
              v-if="hasActiveDenunciaFilters"
              type="button"
              class="btn-clear-all-filters"
              @click="clearDenunciaFilters"
            >
              <PanelIcon name="close" :size="14" />
              <span>Limpar filtros</span>
            </button>
          </div>
          <span class="sr-only" role="status">{{ exportFeedback }}</span>
        </div>
      </section>

      <!-- Modo de visualização: Lista | Mapa | Pontos críticos -->
      <div class="view-toggle" role="group" aria-label="Modo de visualização">
        <button
          type="button"
          class="scope-btn"
          :class="{ 'is-active': viewMode === 'lista' }"
          :aria-pressed="viewMode === 'lista'"
          @click="setViewMode('lista')"
        >
          <PanelIcon name="list" :size="15" />
          <span>Lista</span>
        </button>
        <button
          type="button"
          class="scope-btn"
          :class="{ 'is-active': viewMode === 'mapa' }"
          :aria-pressed="viewMode === 'mapa'"
          @click="setViewMode('mapa')"
        >
          <PanelIcon name="map" :size="15" />
          <span>Mapa</span>
        </button>
        <button
          type="button"
          class="scope-btn"
          :class="{ 'is-active': viewMode === 'pontos' }"
          :aria-pressed="viewMode === 'pontos'"
          @click="setViewMode('pontos')"
        >
          <PanelIcon name="bar-chart" :size="15" />
          <span>Pontos críticos</span>
        </button>
      </div>
    </div>

    <!-- Skeleton no carregamento inicial (F63) -->
    <div
      v-if="isLoadingPartnerIncidents && partnerIncidents.length === 0"
      class="panel-skeleton-layout"
      role="status"
      aria-label="Carregando ocorrências"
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

    <!-- Pontos críticos -->
    <PartnerCriticalPoints
      v-else-if="viewMode === 'pontos'"
      :incidents="locationFilteredIncidents"
      :natureza="denunciaFilterNatureza"
      :file-label="csvCitySlug"
      @select-point="handleCriticalPointSelect"
      @exported="announceSr(`Arquivo CSV do ranking com ${$event} pontos gerado.`)"
    />

    <div
      v-else-if="!partnerLoadError || partnerIncidents.length > 0"
      class="master-detail-grid"
      :class="{ 'is-map-mode': viewMode === 'mapa', 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    >
      <!-- COLUNA ESQUERDA: Lista / Mapa -->
      <section class="master-column" aria-labelledby="partner-list-heading">
        <h3 id="partner-list-heading" ref="listHeadingRef" class="sr-only" tabindex="-1">
          <template v-if="viewMode === 'mapa'">Mapa das ocorrências</template>
          <template v-else>Lista de ocorrências</template>
        </h3>

        <div class="filter-tabs" role="tablist" aria-label="Situação das ocorrências">
          <button
            id="partner-tab-pendentes"
            ref="tabPendentesRef"
            type="button"
            role="tab"
            :aria-selected="partnerFilterTab === 'pendentes'"
            aria-controls="partner-tabpanel"
            :tabindex="partnerFilterTab === 'pendentes' ? 0 : -1"
            class="filter-tab-btn"
            :class="{ 'is-active': partnerFilterTab === 'pendentes' }"
            @click="selectPartnerTab('pendentes')"
            @keydown="handleTabKeydown"
          >
            <span>Em aberto</span>
            <span class="tab-counter">{{ pendingPartnerIncidents.length }}</span>
          </button>

          <button
            id="partner-tab-resolvidas"
            ref="tabResolvidasRef"
            type="button"
            role="tab"
            :aria-selected="partnerFilterTab === 'resolvidas'"
            aria-controls="partner-tabpanel"
            :tabindex="partnerFilterTab === 'resolvidas' ? 0 : -1"
            class="filter-tab-btn"
            :class="{ 'is-active': partnerFilterTab === 'resolvidas' }"
            @click="selectPartnerTab('resolvidas')"
            @keydown="handleTabKeydown"
          >
            <span>Corrigidas</span>
            <span class="tab-counter">{{ resolvedPartnerIncidents.length }}</span>
          </button>
        </div>

        <div
          id="partner-tabpanel"
          role="tabpanel"
          :aria-labelledby="partnerFilterTab === 'pendentes' ? 'partner-tab-pendentes' : 'partner-tab-resolvidas'"
          class="partner-tabpanel"
        >
          <div v-if="filteredPartnerIncidents.length === 0" class="list-empty-state">
            <span class="empty-icon" aria-hidden="true">
              <PanelIcon
                :name="hasActiveDenunciaFilters ? 'search' : partnerFilterTab === 'pendentes' ? 'inbox' : 'check-circle'"
                :size="22"
              />
            </span>
            <p class="empty-title">
              <template v-if="hasActiveDenunciaFilters">Nenhuma ocorrência encontrada para os filtros escolhidos</template>
              <template v-else-if="partnerNearMeCenter">Nenhuma ocorrência num raio de 5 km</template>
              <template v-else-if="partnerFilterTab === 'pendentes'">Nenhuma ocorrência em aberto</template>
              <template v-else>Nenhuma ocorrência corrigida ainda</template>
            </p>
            <p class="empty-desc">
              <template v-if="hasActiveDenunciaFilters">Altere ou limpe a busca e os filtros acima para ver outras ocorrências.</template>
              <template v-else-if="partnerNearMeCenter">Não há ocorrências nesta situação a até 5 km da sua localização atual.</template>
              <template v-else>As ocorrências registradas aparecerão aqui.</template>
            </p>
          </div>

          <!-- Mapa com as ocorrências filtradas + seletor de grupo (F59) -->
          <div v-else-if="viewMode === 'mapa'" class="partner-map-wrap">
            <p class="partner-map-hint">
              O pino da ocorrência selecionada fica destacado. Toque em um pino para abrir os detalhes. Para navegar pelo teclado, use o modo Lista.
            </p>
            <MulteiMapDisplay
              :incidents="filteredPartnerIncidents"
              :initial-center="mapInitialCenter"
              :initial-zoom="13"
              :show-user-location-dot="false"
              :highlight-incident-id="selectedPartnerIncident?.id || ''"
              height="min(520px, 58dvh)"
              @marker-click="handleMapMarkerClick"
            />
            <div
              v-if="mapClusterChoices.length > 1"
              class="map-cluster-picker"
              role="region"
              aria-label="Ocorrências agrupadas neste pino"
            >
              <div class="map-cluster-header">
                <strong class="tabular-nums">{{ mapClusterChoices.length }} ocorrências neste local — escolha qual visualizar:</strong>
                <button
                  type="button"
                  class="btn-inline-clear-static"
                  aria-label="Fechar lista do local agrupado"
                  @click="mapClusterChoices = []"
                >
                  <PanelIcon name="close" :size="15" />
                </button>
              </div>
              <ul class="map-cluster-list">
                <li v-for="groupInc in mapClusterChoices" :key="groupInc.id">
                  <button
                    type="button"
                    class="map-cluster-item-btn"
                    :class="{ 'is-selected': selectedPartnerIncident?.id === groupInc.id }"
                    :aria-current="selectedPartnerIncident?.id === groupInc.id ? 'true' : undefined"
                    @click="selectClusterIncident(groupInc)"
                  >
                    <span class="natureza-pill" :class="getPanelCategoryMeta(groupInc.natureza).pillClass">
                      <PanelIcon :name="getPanelCategoryMeta(groupInc.natureza).icon" :size="12" />
                      {{ getPanelCategoryMeta(groupInc.natureza).shortLabel }}
                    </span>
                    <span class="map-cluster-date tabular-nums">{{ formatIncidentDateTime(groupInc.timestamp) }}</span>
                    <span class="map-cluster-desc">{{ groupInc.descricao || groupInc.description || formatIncidentLocation(groupInc) }}</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <template v-else>
            <ul ref="listRef" class="report-list">
              <li
                v-for="inc in pagedPartnerIncidents"
                :key="inc.id"
                class="report-list-item"
              >
                <button
                  type="button"
                  class="report-item-btn"
                  :class="{ 'is-selected': selectedPartnerIncident?.id === inc.id }"
                  :aria-current="selectedPartnerIncident?.id === inc.id ? 'true' : undefined"
                  :data-incident-id="inc.id"
                  @click="handleListItemClick(inc)"
                >
                  <span class="report-item-top">
                    <span class="natureza-pill" :class="getPanelCategoryMeta(inc.natureza).pillClass">
                      <PanelIcon :name="getPanelCategoryMeta(inc.natureza).icon" :size="13" />
                      {{ getPanelCategoryMeta(inc.natureza).label }}
                    </span>

                    <span v-if="inc.em_revisao_denuncia" class="status-badge status-review">
                      <PanelIcon name="flag" :size="12" />
                      Em revisão
                    </span>

                    <span v-if="partnerNearMeCenter" class="distance-badge tabular-nums">
                      <PanelIcon name="map-pin" :size="12" />
                      {{ formatDistanceFromPartner(inc) }}
                    </span>

                    <span
                      v-if="isAdminRole && inc.possivel_duplicidade"
                      class="duplicity-panel-badge"
                    >
                      <PanelIcon name="alert-triangle" :size="12" />
                      Possível duplicidade
                    </span>
                  </span>

                  <span class="report-item-location">
                    {{ formatIncidentLocation(inc) }}
                  </span>

                  <span class="report-item-reason">
                    {{ inc.descricao || inc.description || 'Ocorrência registrada no mapa' }}
                  </span>

                  <span class="report-item-footer">
                    <span class="report-item-date">
                      {{ formatIncidentDateTime(inc.timestamp) }}
                    </span>

                    <span v-if="isResolved(inc)" class="verdict-mini-badge verdict-improcedente tabular-nums">
                      <template v-if="inc.data_resolucao">Corrigida em {{ formatDateOnly(inc.data_resolucao) }}</template>
                      <template v-else>Corrigida</template>
                    </span>
                    <span v-else class="verdict-mini-badge verdict-pendente tabular-nums">
                      {{ openForLabel(inc) }}
                    </span>
                  </span>
                </button>
              </li>
            </ul>

            <div v-if="remainingCount > 0" class="load-more-wrap">
              <button type="button" class="btn-refresh-list btn-load-more tabular-nums" @click="loadMore">
                Carregar mais ({{ remainingCount }} restantes)
              </button>
            </div>
            <p class="sr-only" role="status">{{ paginationStatus }}</p>
          </template>
        </div>
      </section>

      <!-- COLUNA DIREITA: Detalhes da ocorrência -->
      <section class="detail-column" aria-labelledby="partner-detail-heading">
        <button
          type="button"
          class="btn-mobile-back-list"
          @click="backToList"
        >
          <PanelIcon name="arrow-left" :size="16" />
          <span>Voltar à lista</span>
        </button>

        <div v-if="!selectedPartnerIncident" class="detail-empty-state">
          <span class="empty-icon" aria-hidden="true">
            <PanelIcon name="file-text" :size="22" />
          </span>
          <h3 id="partner-detail-heading" class="empty-title">Selecione uma ocorrência</h3>
          <p class="empty-desc">
            Escolha uma ocorrência da lista para ver a localização e as fotos e, nos casos de mobilidade urbana, informar a correção à população.
          </p>
        </div>

        <div v-else class="detail-card">
          <!-- Aviso de atualização concorrente durante preenchimento de correção (F21) -->
          <div v-if="isSelectedIncidentStale" class="concurrent-update-banner" role="status">
            <span>{{ staleNoticeMessage }}</span>
            <button type="button" class="btn-cancel-edit" @click="dismissStaleAndSync">
              <PanelIcon name="refresh" :size="14" />
              <span>Atualizar visualização</span>
            </button>
          </div>

          <h3 id="partner-detail-heading" ref="detailHeadingRef" class="detail-title" tabindex="-1">
            {{ formatIncidentLocation(selectedPartnerIncident) }}
          </h3>

          <div class="detail-header">
            <div class="detail-header-badges">
              <span class="natureza-pill" :class="getPanelCategoryMeta(selectedPartnerIncident.natureza).pillClass">
                <PanelIcon :name="getPanelCategoryMeta(selectedPartnerIncident.natureza).icon" :size="13" />
                {{ getPanelCategoryMeta(selectedPartnerIncident.natureza).label }}
              </span>

              <span v-if="isResolved(selectedPartnerIncident)" class="verdict-mini-badge verdict-improcedente tabular-nums">
                <template v-if="selectedPartnerIncident.data_resolucao">Corrigida em {{ formatDateOnly(selectedPartnerIncident.data_resolucao) }}</template>
                <template v-else>Corrigida</template>
              </span>
              <span v-else class="verdict-mini-badge verdict-pendente tabular-nums">
                {{ openForLabel(selectedPartnerIncident) }}
              </span>

              <span v-if="selectedPartnerIncident.em_revisao_denuncia" class="status-badge status-review">
                <PanelIcon name="flag" :size="12" />
                Em revisão de reporte
              </span>

              <span v-if="partnerNearMeCenter" class="distance-badge tabular-nums">
                <PanelIcon name="map-pin" :size="12" />
                {{ formatDistanceFromPartner(selectedPartnerIncident) }} de você
              </span>

              <span
                v-if="isAdminRole && selectedPartnerIncident.possivel_duplicidade"
                class="duplicity-panel-badge repeat-badge-lg"
              >
                <PanelIcon name="alert-triangle" :size="13" />
                <template v-if="selectedPartnerIncident.duplicidade_de_id">Possível duplicidade de outra ocorrência próxima</template>
                <template v-else>Possível duplicidade</template>
              </span>
            </div>

            <div class="detail-id-actions">
              <!-- F33: atalho direto para revisar ou alterar a correção na aba de resoluções -->
              <button
                v-if="isResolved(selectedPartnerIncident) && openResolutionForOccurrence && selectedPartnerIncident.id"
                type="button"
                class="btn-cancel-edit"
                @click="openResolutionForOccurrence(String(selectedPartnerIncident.id))"
              >
                <PanelIcon name="edit" :size="14" />
                <span>Revisar ou alterar correção</span>
              </button>
              <!-- F52: CopyCodeButton unificado com fallback visível -->
              <CopyCodeButton
                :code="String(selectedPartnerIncident.id || '')"
                label="Copiar código"
                subject="da ocorrência"
              />
            </div>
          </div>

          <p v-if="partnerResolveSuccess" class="user-success-alert detail-success" role="status">
            {{ partnerResolveSuccess }}
          </p>

          <!-- CORRIGIDA: Antes e depois -->
          <div v-if="isResolved(selectedPartnerIncident)" class="partner-ba-wrapper">
            <div class="panel-ba-grid">
              <section class="panel-ba-card partner-ba-card partner-ba-before" aria-labelledby="partner-ba-before-title">
                <h4 id="partner-ba-before-title" class="partner-ba-title">
                  <PanelIcon name="accessibility" :size="15" />
                  <span>Antes · problema registrado</span>
                </h4>
                <div v-if="beforePhotoUrl" class="photo-wrapper">
                  <button
                    type="button"
                    class="photo-img-button"
                    :aria-label="`Ampliar foto de antes em ${formatIncidentLocation(selectedPartnerIncident)}`"
                    @click="openResolvedGallery('before')"
                  >
                    <img
                      :src="beforePhotoUrl"
                      :alt="`Antes: problema registrado em ${formatIncidentLocation(selectedPartnerIncident)}`"
                      class="detail-photo-img"
                    />
                  </button>
                  <button type="button" class="btn-expand-photo" @click="openResolvedGallery('before')">
                    <PanelIcon name="zoom-in" :size="15" />
                    <span>Ampliar foto de antes</span>
                  </button>
                </div>
                <p v-else class="photo-missing">
                  <PanelIcon name="image" :size="18" />
                  <span>Sem foto disponível</span>
                </p>
                <p class="partner-ba-date">
                  <span class="meta-label">Data do registro</span>
                  <strong class="tabular-nums">{{ formatIncidentDateTime(selectedPartnerIncident.timestamp) }}</strong>
                </p>
                <p v-if="selectedPartnerIncident.descricao" class="partner-ba-desc">
                  <strong>Descrição do registro:</strong> {{ selectedPartnerIncident.descricao }}
                </p>
              </section>

              <section class="panel-ba-card partner-ba-card partner-ba-after" aria-labelledby="partner-ba-after-title">
                <h4 id="partner-ba-after-title" class="partner-ba-title">
                  <PanelIcon name="check-circle" :size="15" />
                  <span>Depois · correção informada</span>
                </h4>
                <div v-if="selectedPartnerIncident.foto_resolucao" class="photo-wrapper">
                  <button
                    type="button"
                    class="photo-img-button"
                    :aria-label="`Ampliar foto de depois em ${formatIncidentLocation(selectedPartnerIncident)}`"
                    @click="openResolvedGallery('after')"
                  >
                    <img
                      :src="selectedPartnerIncident.foto_resolucao"
                      :alt="`Depois: local corrigido em ${formatIncidentLocation(selectedPartnerIncident)}`"
                      class="detail-photo-img"
                    />
                  </button>
                  <button
                    type="button"
                    class="btn-expand-photo"
                    @click="openResolvedGallery('after')"
                  >
                    <PanelIcon name="zoom-in" :size="15" />
                    <span>Ampliar foto de depois</span>
                  </button>
                </div>
                <p v-else class="photo-missing">
                  <PanelIcon name="image" :size="18" />
                  <span>Sem foto disponível</span>
                </p>
                <p class="partner-ba-date">
                  <span class="meta-label">Data da correção</span>
                  <strong class="tabular-nums">{{ formatDateTime(selectedPartnerIncident.data_resolucao) }}</strong>
                </p>
                <p v-if="selectedPartnerIncident.descricao_resolucao" class="partner-ba-desc">
                  <strong>O que foi feito:</strong> {{ selectedPartnerIncident.descricao_resolucao }}
                </p>
              </section>
            </div>
          </div>

          <!-- EM ABERTO: Foto + Resumo rápido (F31) + Ação -->
          <div v-else class="detail-content-split">
            <div class="detail-photo-box">
              <div v-if="currentPartnerSelectedPhotoUrl" class="photo-wrapper">
                <button
                  type="button"
                  class="photo-img-button"
                  :aria-label="`Ampliar foto ${partnerSelectedPhotoIndex + 1} de ${Math.max(1, selectedPartnerIncidentPhotosList.length)} em ${formatIncidentLocation(selectedPartnerIncident)}`"
                  @click="openOpenIncidentGallery"
                >
                  <img
                    :src="currentPartnerSelectedPhotoUrl"
                    :alt="`Foto ${partnerSelectedPhotoIndex + 1} da ocorrência em ${formatIncidentLocation(selectedPartnerIncident)}`"
                    class="detail-photo-img"
                  />
                </button>
                <button
                  v-if="selectedPartnerIncidentPhotosList.length > 1"
                  type="button"
                  class="btn-switch-photo-corner tabular-nums"
                  :aria-label="`Próxima foto (mostrando ${partnerSelectedPhotoIndex + 1} de ${selectedPartnerIncidentPhotosList.length})`"
                  @click="togglePartnerSelectedPhoto"
                >
                  <PanelIcon name="camera" :size="13" />
                  <span>Foto {{ partnerSelectedPhotoIndex + 1 }}/{{ selectedPartnerIncidentPhotosList.length }}</span>
                  <PanelIcon name="arrows-swap" :size="12" />
                </button>
                <button
                  type="button"
                  class="btn-expand-photo"
                  @click="openOpenIncidentGallery"
                >
                  <PanelIcon name="zoom-in" :size="15" />
                  <span>Ampliar foto</span>
                </button>
              </div>
              <p v-else class="photo-missing">
                <PanelIcon name="image" :size="18" />
                <span>Sem foto disponível</span>
              </p>
              <p v-if="selectedPartnerIncident.em_revisao_denuncia && currentPartnerSelectedPhotoUrl" class="staff-photo-note">
                Foto visível apenas para a equipe do painel enquanto a ocorrência está em revisão.
              </p>
            </div>

            <!-- F31: Resumo compacto antes do formulário de correção -->
            <dl class="detail-quick-summary" aria-label="Resumo rápido da ocorrência">
              <div class="detail-quick-summary-item">
                <dt>Registrada em</dt>
                <dd class="tabular-nums">{{ formatIncidentDateTime(selectedPartnerIncident.timestamp) }}</dd>
              </div>
              <div class="detail-quick-summary-item">
                <dt>Endereço</dt>
                <dd>{{ formatIncidentLocation(selectedPartnerIncident) }}</dd>
              </div>
              <div
                v-if="selectedPartnerIncident.natureza === 'urbana' || selectedPartnerIncident.descricao"
                class="detail-quick-summary-item is-full"
              >
                <dt>Descrição do registro</dt>
                <dd>{{ selectedPartnerIncident.descricao || 'Não informada' }}</dd>
              </div>
              <div v-if="hasPanelCoords(selectedPartnerIncident.latitude, selectedPartnerIncident.longitude)" class="detail-quick-summary-actions">
                <button
                  type="button"
                  class="btn-open-multei-map"
                  @click="openMulteiLocationModalFor(selectedPartnerIncident)"
                >
                  <PanelIcon name="map" :size="15" />
                  <span>Abrir local no mapa</span>
                </button>
              </div>
            </dl>

            <div class="detail-moderation-box">
              <section
                v-if="selectedPartnerIncident.em_revisao_denuncia"
                class="partner-info-box partner-review-box"
                aria-labelledby="partner-review-title"
              >
                <h4 id="partner-review-title" class="box-section-title info-box-heading">
                  <PanelIcon name="flag" :size="16" />
                  <span>Em revisão de reporte</span>
                </h4>
                <p class="partner-info-text">
                  Aguardando moderação da Vale PcD; não é possível informar correção enquanto a ocorrência está em revisão.
                </p>
              </section>

              <PartnerResolveForm
                v-else-if="selectedPartnerIncident.natureza === 'urbana'"
                :key="selectedPartnerIncident.id"
                :incident="selectedPartnerIncident"
                :initial-draft="resolveDrafts[String(selectedPartnerIncident.id || '')]"
                @draft-change="handleResolveDraftChange(String(selectedPartnerIncident.id || ''), $event)"
                @resolved="handlePartnerResolved"
                @under-review="handlePartnerUnderReview"
              />

              <section v-else class="partner-info-box" aria-labelledby="partner-transito-title">
                <h4 id="partner-transito-title" class="box-section-title info-box-heading">
                  <PanelIcon name="car" :size="16" />
                  <span>Infração de trânsito</span>
                </h4>
                <p class="partner-info-text">
                  Veículo parado de forma irregular (vaga para pessoa com deficiência, área zebrada, faixa de pedestres ou calçada). Use estas ocorrências e a visão <strong>Pontos críticos</strong> para orientar a fiscalização. A comprovação de correção com foto de antes e depois é usada apenas em ocorrências de <strong>Mobilidade urbana</strong>.
                </p>
              </section>
            </div>
          </div>

          <!-- Dados da ocorrência -->
          <section class="detail-metadata-box" aria-labelledby="partner-meta-title">
            <h4 id="partner-meta-title" class="box-section-title">Dados da ocorrência</h4>
            <div class="metadata-grid">
              <div class="meta-item">
                <span class="meta-label">Data do registro</span>
                <span class="meta-value">{{ formatIncidentDateTime(selectedPartnerIncident.timestamp) }}</span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Cidade / UF</span>
                <span class="meta-value">
                  {{ [selectedPartnerIncident.cidade, selectedPartnerIncident.estado].filter(Boolean).join(' / ') || 'Não informada' }}
                </span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Rua / Bairro</span>
                <span class="meta-value">
                  {{ [selectedPartnerIncident.rua, selectedPartnerIncident.bairro].filter(Boolean).join(' - ') || 'Não informado' }}
                </span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Localização</span>
                <div v-if="hasPanelCoords(selectedPartnerIncident.latitude, selectedPartnerIncident.longitude)" class="meta-value meta-coords-row">
                  <button
                    type="button"
                    class="btn-open-multei-map"
                    @click="openMulteiLocationModalFor(selectedPartnerIncident)"
                  >
                    <PanelIcon name="map" :size="15" />
                    <span>Abrir local no mapa</span>
                  </button>
                  <details class="coords-details">
                    <summary>Ver coordenadas</summary>
                    <p class="coords-text">
                      {{ formatPanelCoords(selectedPartnerIncident.latitude, selectedPartnerIncident.longitude) }}
                    </p>
                  </details>
                </div>
                <span v-else class="meta-value">Coordenadas não informadas</span>
              </div>
              <div
                v-if="selectedPartnerIncident.natureza === 'urbana' || selectedPartnerIncident.descricao"
                class="meta-item meta-item-full"
              >
                <span class="meta-label">Descrição do registro</span>
                <span class="meta-value">
                  {{ selectedPartnerIncident.descricao || 'Não informada' }}
                </span>
              </div>
            </div>
          </section>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import type { ReportedIncident } from '~/types';
import { requestUserLocation, normalizeState } from '~/services/geoService';
import { BRAZIL_STATES, normalizeSearchText } from '~/services/ibgeService';
import {
  fetchPartnerIncidentsFromFirebase,
  fetchMulteiStatsOnce,
  normalizeCityKey,
  type ResolvedIncidentPanelItem,
  type ResolutionReviewDecision
} from '~/services/firebaseService';
import {
  useMulteiPanelShared,
  getPanelDistanceMeters as getDistanceMeters,
  formatPanelDateTime as formatDateTime,
  formatPanelIncidentLocation as formatIncidentLocation,
  formatPanelCoords,
  formatPanelUpdatedAt,
  getPanelCategoryMeta,
  hasPanelCoords,
  normalizePanelSearch,
  type PanelLightboxPhoto
} from '~/composables/useMulteiPanelShared';
import {
  extractStreetName,
  isIncidentOpen,
  parseIncidentTime,
  type CriticalPointGroupBy,
  type CriticalPointNatureza
} from '~/utils/multeiCriticalPoints';
import { buildCsv, downloadCsv, type CsvColumn } from '~/utils/multeiCsv';
import PartnerCitySummary from '~/components/multei/panel/partner/PartnerCitySummary.vue';
import PartnerCriticalPoints from '~/components/multei/panel/partner/PartnerCriticalPoints.vue';
import PartnerResolveForm, { type PartnerResolveDraft } from '~/components/multei/panel/partner/PartnerResolveForm.vue';
import PanelIcon from './PanelIcon.vue';
import CopyCodeButton from './CopyCodeButton.vue';

const props = defineProps<{ active: boolean }>();

const emit = defineEmits<{
  (e: 'badge-count', count: number | null): void;
  (e: 'resolution-submitted', incident?: ReportedIncident): void;
}>();

const route = useRoute();
const router = useRouter();

const {
  userProfile,
  isAdminRole,
  announceSr,
  openPanelLightbox,
  openMulteiLocationModalFor,
  registerDirtyChecker,
  openResolutionForOccurrence
} = useMulteiPanelShared();

const PAGE_SIZE = 50;
const MOBILE_QUERY = '(max-width: 960px)';
const DAY_MS = 86400000;

type PeriodValue = '' | '7' | '30' | '90' | '365';
type SortValue = 'recentes' | 'antigas' | 'proximas' | 'reportadas';
type ViewMode = 'lista' | 'mapa' | 'pontos';

const PERIOD_OPTIONS: Array<{ value: PeriodValue; label: string }> = [
  { value: '7', label: 'Últimos 7 dias' },
  { value: '30', label: 'Últimos 30 dias' },
  { value: '90', label: 'Últimos 90 dias' },
  { value: '365', label: 'Últimos 12 meses' },
  { value: '', label: 'Todo o período' }
];

// Estado principal
const partnerIncidents = ref<ReportedIncident[]>([]);
const hasLoadedPartnerIncidents = ref(false);
const panelStatsTotalGeral = ref<number | null>(null);
const panelStatsResolvidos = ref<number | null>(null);
const panelStatsAppInstalls = ref<{
  total: number;
  android: number;
  ios: number;
  desktop: number;
} | null>(null);
const isLoadingPartnerIncidents = ref(false);
const isLocatingPartnerGps = ref(false);
const partnerNearMeCenter = ref<{ latitude: number; longitude: number } | null>(null);
const partnerGpsError = ref('');
const partnerLoadError = ref('');
const partnerFilterTab = ref<'pendentes' | 'resolvidas'>('pendentes');
const selectedPartnerIncident = ref<ReportedIncident | null>(null);
const pendingDeepLinkItemId = ref('');
const partnerResolveSuccess = ref('');
const viewMode = ref<ViewMode>('lista');
const visibleCount = ref(PAGE_SIZE);
const lastUpdatedAt = ref<number | null>(null);
const nowTick = ref(Date.now());
const exportFeedback = ref('');
let exportFeedbackTimer: ReturnType<typeof setTimeout> | null = null;

// F59: seletor inline quando um pino no mapa agrupa múltiplas ocorrências
const mapClusterChoices = ref<ReportedIncident[]>([]);

// F21: rascunhos de comprovação por ocorrência + aviso de atualização concorrente
const resolveDrafts = ref<Record<string, PartnerResolveDraft>>({});
const isSelectedIncidentStale = ref(false);
const staleNoticeMessage = ref('');

const handleResolveDraftChange = (incidentId: string, draft: PartnerResolveDraft) => {
  if (!incidentId) return;
  const hasContent = Boolean(draft.photoWebp || draft.description.trim());
  if (!hasContent) {
    if (Object.prototype.hasOwnProperty.call(resolveDrafts.value, incidentId)) {
      const next = { ...resolveDrafts.value };
      delete next[incidentId];
      resolveDrafts.value = next;
    }
  } else {
    resolveDrafts.value = { ...resolveDrafts.value, [incidentId]: draft };
  }
};

const clearResolveDraft = (incidentId?: string) => {
  if (!incidentId || !Object.prototype.hasOwnProperty.call(resolveDrafts.value, incidentId)) return;
  const next = { ...resolveDrafts.value };
  delete next[incidentId];
  resolveDrafts.value = next;
};

const hasDraftFor = (inc?: ReportedIncident | null): boolean =>
  Boolean(inc?.id && Object.prototype.hasOwnProperty.call(resolveDrafts.value, String(inc.id)));

// Mobile
const isMobile = ref(false);
const mobileDetailOpen = ref(false);
let lastListFocusId = '';

// Refs de DOM
const searchInputRef = ref<HTMLInputElement | null>(null);
const listRef = ref<HTMLElement | null>(null);
const listHeadingRef = ref<HTMLElement | null>(null);
const detailHeadingRef = ref<HTMLElement | null>(null);
const tabPendentesRef = ref<HTMLButtonElement | null>(null);
const tabResolvidasRef = ref<HTMLButtonElement | null>(null);

// Filtros
const denunciaSearchQuery = ref('');
const denunciaFilterEstado = ref('');
const denunciaFilterCidade = ref('');
const denunciaFilterBairro = ref('');
const denunciaFilterNatureza = ref<'' | 'transito' | 'urbana'>('');
const denunciaFilterPeriodo = ref<PeriodValue>('');
const denunciaSortBy = ref<SortValue>('recentes');
const criticalPointFilter = ref<{ groupBy: CriticalPointGroupBy; key: string; label: string } | null>(null);

const partnerCityLabel = computed(() => {
  const p = userProfile.value;
  if (!p?.cidade) return '';
  return p.estado ? `${p.cidade}/${p.estado}` : p.cidade;
});

const periodLabel = computed(
  () => PERIOD_OPTIONS.find((o) => o.value === denunciaFilterPeriodo.value)?.label || 'Todo o período'
);

const summaryTitle = computed(() => {
  if (partnerNearMeCenter.value) return 'Resumo ao seu redor (5 km)';
  if (isAdminRole.value) {
    return denunciaFilterCidade.value.trim() ? `Resumo de ${denunciaFilterCidade.value.trim()}` : 'Resumo geral';
  }
  return partnerCityLabel.value ? `Resumo de ${partnerCityLabel.value}` : 'Resumo da cidade';
});

// F15: ao trocar UF, limpa a cidade em vez de forçar a capital
const handleDenunciaEstadoFilterChange = () => {
  denunciaFilterCidade.value = '';
  denunciaFilterBairro.value = '';
};

const clearDenunciaFilters = () => {
  denunciaSearchQuery.value = '';
  denunciaFilterEstado.value = '';
  denunciaFilterCidade.value = '';
  denunciaFilterBairro.value = '';
  denunciaFilterNatureza.value = '';
  denunciaFilterPeriodo.value = '';
  criticalPointFilter.value = null;
};

const clearCriticalPointFilter = () => {
  const label = criticalPointFilter.value?.label;
  criticalPointFilter.value = null;
  if (label) announceSr(`Filtro do ponto crítico ${label} removido.`);
};

const hasActiveDenunciaFilters = computed(() =>
  Boolean(
    denunciaSearchQuery.value.trim() ||
      (isAdminRole.value && (denunciaFilterEstado.value || denunciaFilterCidade.value.trim())) ||
      denunciaFilterBairro.value.trim() ||
      denunciaFilterNatureza.value ||
      denunciaFilterPeriodo.value ||
      criticalPointFilter.value
  )
);

const isResolved = (inc: ReportedIncident) => !isIncidentOpen(inc);
const isUrbana = (inc: ReportedIncident) => inc?.natureza === 'urbana';
const categoryLabel = (inc: ReportedIncident) => getPanelCategoryMeta(inc.natureza).label;

const toIso = (raw: unknown): string => {
  const t = parseIncidentTime(raw);
  return Number.isFinite(t) ? new Date(t).toISOString() : '';
};

const formatIncidentDateTime = (raw: unknown) => formatDateTime(toIso(raw));

const formatDateOnly = (raw: unknown) => {
  const t = parseIncidentTime(raw);
  if (!Number.isFinite(t)) return '';
  return new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const openForLabel = (inc: ReportedIncident) => {
  const t = parseIncidentTime(inc.timestamp);
  if (!Number.isFinite(t)) return 'Aberta';
  const days = Math.max(0, Math.floor((nowTick.value - t) / DAY_MS));
  if (days === 0) return 'Aberta hoje';
  if (days === 1) return 'Aberta há 1 dia';
  return `Aberta há ${days} dias`;
};

const lastUpdatedLabel = computed(() => formatPanelUpdatedAt(lastUpdatedAt.value));

const normalizeGroupText = (raw: unknown) =>
  String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const incidentUf = (inc: ReportedIncident) =>
  (normalizeState(inc.estado || '') || inc.estado || '').trim().toUpperCase();

const partnerScopedIncidents = computed(() => {
  if (isAdminRole.value) return partnerIncidents.value;
  const partnerCity = normalizeSearchText(userProfile.value?.cidade || '');
  const partnerUf = (normalizeState(userProfile.value?.estado || '') || userProfile.value?.estado || '')
    .trim()
    .toUpperCase();

  return partnerIncidents.value.filter((inc) => {
    if (partnerCity && normalizeSearchText(inc.cidade) !== partnerCity) return false;
    if (partnerUf) {
      const incUf = incidentUf(inc);
      if (incUf && incUf !== partnerUf) return false;
    }
    return true;
  });
});

const availableDenunciaBairros = computed(() => {
  const targetUf = isAdminRole.value ? denunciaFilterEstado.value.trim().toUpperCase() : '';
  const targetCity = isAdminRole.value ? normalizeSearchText(denunciaFilterCidade.value) : '';
  const seen = new Map<string, string>();

  for (const inc of partnerScopedIncidents.value) {
    if (targetUf && incidentUf(inc) !== targetUf) continue;
    if (targetCity && normalizeSearchText(inc.cidade) !== targetCity) continue;
    const b = (inc.bairro || '').trim();
    const key = normalizeGroupText(b);
    if (b && !seen.has(key)) seen.set(key, b);
  }

  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
});

const periodCutoff = computed(() => {
  const days = Number(denunciaFilterPeriodo.value);
  return days > 0 ? nowTick.value - days * DAY_MS : null;
});

const matchesAdminLocation = (inc: ReportedIncident, targetUf: string, targetCity: string) => {
  if (targetUf && incidentUf(inc) !== targetUf) return false;
  if (targetCity && normalizeSearchText(inc.cidade) !== targetCity) return false;
  return true;
};

const matchesPeriod = (inc: ReportedIncident) => {
  const cutoff = periodCutoff.value;
  if (cutoff === null) return true;
  const t = parseIncidentTime(inc.timestamp);
  return Number.isFinite(t) && t >= cutoff;
};

const summaryIncidents = computed(() => {
  const targetUf = isAdminRole.value ? denunciaFilterEstado.value.trim().toUpperCase() : '';
  const targetCity = isAdminRole.value ? normalizeSearchText(denunciaFilterCidade.value) : '';
  return partnerScopedIncidents.value.filter(
    (inc) => matchesAdminLocation(inc, targetUf, targetCity) && matchesPeriod(inc)
  );
});

const locationFilteredIncidents = computed(() => {
  const query = normalizePanelSearch(denunciaSearchQuery.value);
  const targetBairro = normalizeGroupText(denunciaFilterBairro.value);
  return summaryIncidents.value.filter((inc) => {
    if (targetBairro && !normalizeGroupText(inc.bairro).includes(targetBairro)) return false;
    if (query) {
      const haystack = normalizePanelSearch(
        [inc.id, inc.rua, inc.bairro, inc.cidade, inc.descricao, inc.description].filter(Boolean).join(' ')
      );
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
});

const matchesCriticalPoint = (inc: ReportedIncident) => {
  const cp = criticalPointFilter.value;
  if (!cp) return true;
  const label = cp.groupBy === 'rua' ? extractStreetName(inc.rua) : inc.bairro;
  return normalizeGroupText(label) === cp.key;
};

const baseFilteredPartnerIncidents = computed(() => {
  const targetNatureza = denunciaFilterNatureza.value;
  return locationFilteredIncidents.value.filter((inc) => {
    if (targetNatureza) {
      const incNatureza = isUrbana(inc) ? 'urbana' : 'transito';
      if (incNatureza !== targetNatureza) return false;
    }
    return matchesCriticalPoint(inc);
  });
});

const hasReportCounts = computed(() =>
  partnerScopedIncidents.value.some((inc) => typeof (inc as any).total_reports === 'number')
);

const distanceFromCenter = (inc: ReportedIncident) => {
  const c = partnerNearMeCenter.value;
  if (!c) return Number.POSITIVE_INFINITY;
  const d = getDistanceMeters(c.latitude, c.longitude, Number(inc.latitude), Number(inc.longitude));
  return Number.isFinite(d) ? d : Number.POSITIVE_INFINITY;
};

const sortIncidents = (list: ReportedIncident[]) => {
  const sortBy = denunciaSortBy.value;
  const timeOf = (inc: ReportedIncident) => {
    const t = parseIncidentTime(inc.timestamp);
    return Number.isFinite(t) ? t : 0;
  };
  const copy = list.slice();
  if (sortBy === 'antigas') {
    copy.sort((a, b) => timeOf(a) - timeOf(b));
  } else if (sortBy === 'proximas' && partnerNearMeCenter.value) {
    copy.sort((a, b) => distanceFromCenter(a) - distanceFromCenter(b));
  } else if (sortBy === 'reportadas') {
    copy.sort(
      (a, b) =>
        Number((b as any).total_reports || 0) - Number((a as any).total_reports || 0) || timeOf(b) - timeOf(a)
    );
  } else {
    copy.sort((a, b) => timeOf(b) - timeOf(a));
  }
  return copy;
};

const pendingPartnerIncidents = computed(() =>
  sortIncidents(baseFilteredPartnerIncidents.value.filter((inc) => !isResolved(inc)))
);

const resolvedPartnerIncidents = computed(() =>
  sortIncidents(baseFilteredPartnerIncidents.value.filter((inc) => isResolved(inc)))
);

const filteredPartnerIncidents = computed(() =>
  partnerFilterTab.value === 'pendentes'
    ? pendingPartnerIncidents.value
    : resolvedPartnerIncidents.value
);

const pagedPartnerIncidents = computed(() => filteredPartnerIncidents.value.slice(0, visibleCount.value));
const remainingCount = computed(() => Math.max(0, filteredPartnerIncidents.value.length - visibleCount.value));
const paginationStatus = ref('');

const loadMore = async () => {
  const firstNewIndex = visibleCount.value;
  visibleCount.value += PAGE_SIZE;
  const shown = Math.min(visibleCount.value, filteredPartnerIncidents.value.length);
  paginationStatus.value = `Mostrando ${shown} de ${filteredPartnerIncidents.value.length} ocorrências.`;
  await nextTick();
  const buttons = listRef.value?.querySelectorAll<HTMLButtonElement>('.report-item-btn');
  buttons?.[firstNewIndex]?.focus();
};

watch(
  [
    partnerFilterTab,
    denunciaSortBy,
    denunciaSearchQuery,
    denunciaFilterEstado,
    denunciaFilterCidade,
    denunciaFilterBairro,
    denunciaFilterNatureza,
    denunciaFilterPeriodo,
    criticalPointFilter,
    partnerNearMeCenter
  ],
  () => {
    visibleCount.value = PAGE_SIZE;
    paginationStatus.value = '';
    mapClusterChoices.value = [];
  }
);

watch(partnerNearMeCenter, (center) => {
  if (!center && denunciaSortBy.value === 'proximas') denunciaSortBy.value = 'recentes';
});

watch(hasReportCounts, (has) => {
  if (!has && denunciaSortBy.value === 'reportadas') denunciaSortBy.value = 'recentes';
});

const mapInitialCenter = computed(() => {
  if (partnerNearMeCenter.value) {
    return { ...partnerNearMeCenter.value, isSearchResult: true };
  }
  const first = filteredPartnerIncidents.value.find((inc) =>
    hasPanelCoords(inc.latitude, inc.longitude)
  );
  if (first) {
    return { latitude: Number(first.latitude), longitude: Number(first.longitude), isSearchResult: true };
  }
  return { latitude: -23.55052, longitude: -46.633308, isSearchResult: true };
});

// F19: badge da aba sempre reflete total em aberto do escopo sem filtros ativos
const partnerTabBadgeCount = computed<number | null>(() => {
  if (hasLoadedPartnerIncidents.value || partnerIncidents.value.length > 0) {
    return partnerScopedIncidents.value.filter((inc) => !isResolved(inc)).length;
  }
  if (
    isAdminRole.value &&
    typeof panelStatsTotalGeral.value === 'number' &&
    typeof panelStatsResolvidos.value === 'number'
  ) {
    return Math.max(0, panelStatsTotalGeral.value - panelStatsResolvidos.value);
  }
  return null;
});

const applyAdminStatsSnapshot = (stats?: {
  totalGeral?: number;
  resolvidos?: number;
  instalacoesApp?: number;
  instalacoesAndroid?: number;
  instalacoesIos?: number;
  instalacoesDesktop?: number;
} | null) => {
  if (!stats) return;
  if (typeof stats.totalGeral === 'number') panelStatsTotalGeral.value = stats.totalGeral;
  if (typeof stats.resolvidos === 'number') panelStatsResolvidos.value = stats.resolvidos;
  panelStatsAppInstalls.value = {
    total: Math.max(0, Number(stats.instalacoesApp || 0)),
    android: Math.max(0, Number(stats.instalacoesAndroid || 0)),
    ios: Math.max(0, Number(stats.instalacoesIos || 0)),
    desktop: Math.max(0, Number(stats.instalacoesDesktop || 0))
  };
};

const loadAdminStatsSummary = async (forceRefresh = false) => {
  try {
    const stats = await fetchMulteiStatsOnce(
      (cached) => {
        applyAdminStatsSnapshot(cached);
      },
      { forceRefresh }
    );
    applyAdminStatsSnapshot(stats);
  } catch {}
};

// Fotos da ocorrência selecionada
const partnerSelectedPhotoIndex = ref(0);

watch(
  () => selectedPartnerIncident.value?.id,
  () => {
    partnerSelectedPhotoIndex.value = 0;
    isSelectedIncidentStale.value = false;
    staleNoticeMessage.value = '';
  }
);

const selectedPartnerIncidentPhotosList = computed(() => {
  const inc = selectedPartnerIncident.value;
  if (!inc) return [];
  if (Array.isArray(inc.fotosUrls) && inc.fotosUrls.length > 0) {
    return inc.fotosUrls.filter(Boolean);
  }
  const p1 = inc.fotoUrl || inc.maskedImageUrl || '';
  const p2 = inc.fotoUrl2 || '';
  return [p1, p2].filter(Boolean) as string[];
});

const currentPartnerSelectedPhotoUrl = computed(() => {
  const list = selectedPartnerIncidentPhotosList.value;
  if (list.length === 0) {
    return selectedPartnerIncident.value?.fotoUrl || selectedPartnerIncident.value?.maskedImageUrl || '';
  }
  return list[partnerSelectedPhotoIndex.value] || list[0] || '';
});

const beforePhotoUrl = computed(
  () => selectedPartnerIncident.value?.fotoUrl || selectedPartnerIncident.value?.maskedImageUrl || ''
);

const togglePartnerSelectedPhoto = () => {
  const list = selectedPartnerIncidentPhotosList.value;
  if (list.length <= 1) return;
  partnerSelectedPhotoIndex.value = (partnerSelectedPhotoIndex.value + 1) % list.length;
};

// F41/F42: galerias com alt contextual
const openResolvedGallery = (target: 'before' | 'after') => {
  const inc = selectedPartnerIncident.value;
  if (!inc) return;
  const where = formatIncidentLocation(inc);
  const gallery: PanelLightboxPhoto[] = [];
  let startIndex = 0;
  if (beforePhotoUrl.value) {
    gallery.push({
      url: beforePhotoUrl.value,
      alt: `Antes: problema registrado em ${where}`,
      caption: `Antes · ${where}`
    });
  }
  if (inc.foto_resolucao) {
    if (target === 'after') startIndex = gallery.length;
    gallery.push({
      url: inc.foto_resolucao,
      alt: `Depois: local corrigido em ${where}`,
      caption: `Depois · ${where}`
    });
  }
  if (gallery.length > 0) openPanelLightbox(gallery, startIndex);
};

const openOpenIncidentGallery = () => {
  const inc = selectedPartnerIncident.value;
  if (!inc) return;
  const where = formatIncidentLocation(inc);
  const list = selectedPartnerIncidentPhotosList.value;
  if (list.length === 0) return;
  const gallery: PanelLightboxPhoto[] = list.map((url, idx) => ({
    url,
    alt: `${categoryLabel(inc)} — foto ${idx + 1} de ${list.length} em ${where}`,
    caption: where
  }));
  openPanelLightbox(gallery, Math.min(partnerSelectedPhotoIndex.value, gallery.length - 1));
};

const formatDistanceFromPartner = (inc: ReportedIncident): string => {
  if (!partnerNearMeCenter.value) return '';
  const meters = distanceFromCenter(inc);
  if (!Number.isFinite(meters)) return '';
  if (meters < 1000) return `a ${Math.round(meters)} m`;
  return `a ${(meters / 1000).toFixed(1).replace('.', ',')} km`;
};

const dismissStaleAndSync = () => {
  isSelectedIncidentStale.value = false;
  staleNoticeMessage.value = '';
  const current = selectedPartnerIncident.value;
  if (current?.id) {
    clearResolveDraft(String(current.id));
    const fresh = filteredPartnerIncidents.value.find((i) => i.id === current.id);
    if (fresh) {
      selectedPartnerIncident.value = fresh;
      return;
    }
  }
  selectedPartnerIncident.value = filteredPartnerIncidents.value[0] || null;
};

watch(filteredPartnerIncidents, (list) => {
  if (pendingDeepLinkItemId.value && partnerScopedIncidents.value.length > 0) {
    const match = partnerScopedIncidents.value.find((i) => i.id === pendingDeepLinkItemId.value);
    pendingDeepLinkItemId.value = '';
    if (match) {
      partnerFilterTab.value = isResolved(match) ? 'resolvidas' : 'pendentes';
      selectedPartnerIncident.value = match;
      return;
    }
  }
  if (!selectedPartnerIncident.value) {
    selectedPartnerIncident.value = list[0] || null;
    return;
  }
  if (isSelectedIncidentStale.value || hasDraftFor(selectedPartnerIncident.value)) {
    return;
  }
  const stillExists = list.some((i) => i.id === selectedPartnerIncident.value?.id);
  if (!stillExists) {
    selectedPartnerIncident.value = list[0] || null;
    if (!selectedPartnerIncident.value) mobileDetailOpen.value = false;
  }
});

// Sincronização leve com URL (F35)
const syncQueryWithSelection = () => {
  if (!props.active) return;
  const targetView = viewMode.value;
  const targetStatus = partnerFilterTab.value;
  const targetItem = viewMode.value === 'pontos' ? '' : String(selectedPartnerIncident.value?.id || '');
  if (
    String(route.query.view || '') === targetView &&
    String(route.query.status || '') === targetStatus &&
    String(route.query.item || '') === targetItem
  ) {
    return;
  }
  const nextQuery: Record<string, any> = { ...route.query, view: targetView, status: targetStatus };
  if (targetItem) nextQuery.item = targetItem;
  else delete nextQuery.item;
  void router.replace({ query: nextQuery });
};

const hydrateFromRouteQuery = () => {
  if (!props.active) return;
  const qView = String(route.query.view || '');
  if (qView === 'lista' || qView === 'mapa' || qView === 'pontos') {
    viewMode.value = qView;
  }
  const qStatus = String(route.query.status || '');
  if (qStatus === 'pendentes' || qStatus === 'resolvidas') {
    partnerFilterTab.value = qStatus;
  }
  const qItem = String(route.query.item || '').trim();
  if (qItem && selectedPartnerIncident.value?.id !== qItem) {
    const found = partnerScopedIncidents.value.find((i) => i.id === qItem);
    if (found) {
      partnerFilterTab.value = isResolved(found) ? 'resolvidas' : 'pendentes';
      selectedPartnerIncident.value = found;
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

watch([viewMode, partnerFilterTab, () => selectedPartnerIncident.value?.id], () => {
  syncQueryWithSelection();
});

const loadPartnerDenuncias = async (options?: { silent?: boolean } | Event) => {
  if (!userProfile.value) return;
  const isSilent = Boolean(
    options && typeof options === 'object' && 'silent' in options && options.silent && partnerIncidents.value.length > 0
  );
  if (!isSilent) {
    isLoadingPartnerIncidents.value = true;
    partnerGpsError.value = '';
    partnerLoadError.value = '';
  }
  if (isAdminRole.value) {
    void loadAdminStatsSummary(!isSilent);
  }
  try {
    const items = await fetchPartnerIncidentsFromFirebase({
      cidade: isAdminRole.value ? undefined : userProfile.value.cidade,
      estado: isAdminRole.value ? undefined : userProfile.value.estado,
      center: partnerNearMeCenter.value,
      radiusKm: 5,
      includeStaffPhotos: true
    });
    partnerIncidents.value = items;
    hasLoadedPartnerIncidents.value = true;
    partnerLoadError.value = '';
    lastUpdatedAt.value = Date.now();
    nowTick.value = Date.now();
    if (isAdminRole.value && !partnerNearMeCenter.value) {
      panelStatsTotalGeral.value = items.length;
    }

    if (pendingDeepLinkItemId.value) {
      const match = partnerScopedIncidents.value.find((i) => i.id === pendingDeepLinkItemId.value);
      pendingDeepLinkItemId.value = '';
      if (match) {
        partnerFilterTab.value = isResolved(match) ? 'resolvidas' : 'pendentes';
        selectedPartnerIncident.value = match;
        return;
      }
    }

    const currentList = filteredPartnerIncidents.value;
    if (selectedPartnerIncident.value) {
      const updated = currentList.find((i) => i.id === selectedPartnerIncident.value?.id);
      if (updated) {
        selectedPartnerIncident.value = updated;
        return;
      }
      if (isSilent && hasDraftFor(selectedPartnerIncident.value)) {
        const stillAny = items.find((i) => i.id === selectedPartnerIncident.value?.id);
        isSelectedIncidentStale.value = true;
        staleNoticeMessage.value = stillAny
          ? 'O status desta ocorrência foi atualizado em outra sessão enquanto você preenchia a correção. Seu rascunho foi mantido.'
          : 'Esta ocorrência foi removida da lista em outra sessão enquanto você preenchia a correção. Seu rascunho foi mantido.';
        return;
      }
    }
    selectedPartnerIncident.value = currentList[0] || null;
  } catch (err) {
    console.warn('[painel] Erro ao carregar ocorrências da cidade:', err);
    if (!isSilent || partnerIncidents.value.length === 0) {
      partnerLoadError.value = 'Não foi possível carregar as ocorrências agora. Verifique sua conexão e tente novamente.';
    }
  } finally {
    if (!isSilent) {
      isLoadingPartnerIncidents.value = false;
    }
  }
};

const handlePartnerAroundMe = async () => {
  if (isLocatingPartnerGps.value) return;
  isLocatingPartnerGps.value = true;
  partnerGpsError.value = '';
  try {
    const coords = await requestUserLocation();
    partnerNearMeCenter.value = {
      latitude: coords.latitude,
      longitude: coords.longitude
    };
    announceSr('Localização obtida. Buscando ocorrências num raio de 5 km.');
    await loadPartnerDenuncias();
  } catch {
    partnerGpsError.value =
      'Não foi possível acessar a sua localização. Permita o acesso à localização no navegador para usar “Ao meu redor (5 km)”.';
  } finally {
    isLocatingPartnerGps.value = false;
  }
};

const clearPartnerAroundMe = async () => {
  if (!partnerNearMeCenter.value) return;
  partnerNearMeCenter.value = null;
  partnerGpsError.value = '';
  await loadPartnerDenuncias();
};

const resetSelectionFeedback = () => {
  partnerResolveSuccess.value = '';
};

const selectPartnerTab = (tab: 'pendentes' | 'resolvidas') => {
  if (partnerFilterTab.value === tab) return;
  partnerFilterTab.value = tab;
  mapClusterChoices.value = [];
  const list = tab === 'pendentes' ? pendingPartnerIncidents.value : resolvedPartnerIncidents.value;
  selectedPartnerIncident.value = list[0] || null;
  resetSelectionFeedback();
};

const handleTabKeydown = async (e: KeyboardEvent) => {
  let next: 'pendentes' | 'resolvidas' | null = null;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    next = partnerFilterTab.value === 'pendentes' ? 'resolvidas' : 'pendentes';
  } else if (e.key === 'Home') {
    next = 'pendentes';
  } else if (e.key === 'End') {
    next = 'resolvidas';
  }
  if (!next) return;
  e.preventDefault();
  selectPartnerTab(next);
  await nextTick();
  (next === 'pendentes' ? tabPendentesRef.value : tabResolvidasRef.value)?.focus();
};

const selectPartnerIncident = (inc: ReportedIncident) => {
  selectedPartnerIncident.value = inc;
  resetSelectionFeedback();
};

const focusDetailHeading = async () => {
  await nextTick();
  detailHeadingRef.value?.scrollIntoView({ block: 'start' });
  detailHeadingRef.value?.focus();
};

const openMobileDetail = async () => {
  mobileDetailOpen.value = true;
  await focusDetailHeading();
};

const handleListItemClick = (inc: ReportedIncident) => {
  selectPartnerIncident(inc);
  lastListFocusId = String(inc.id || '');
  if (isMobile.value) void openMobileDetail();
};

const focusListItemById = (id: string) => {
  if (!id) return false;
  const idx = filteredPartnerIncidents.value.findIndex((i) => i.id === id);
  if (idx >= visibleCount.value) {
    visibleCount.value = Math.ceil((idx + 1) / PAGE_SIZE) * PAGE_SIZE;
  }
  const buttons = listRef.value?.querySelectorAll<HTMLButtonElement>('.report-item-btn');
  const target = buttons ? Array.from(buttons).find((b) => b.dataset.incidentId === id) : null;
  if (target) {
    target.focus();
    return true;
  }
  return false;
};

const backToList = async () => {
  mobileDetailOpen.value = false;
  await nextTick();
  await nextTick();
  const focused =
    viewMode.value === 'lista' &&
    focusListItemById(lastListFocusId || String(selectedPartnerIncident.value?.id || ''));
  if (!focused) listHeadingRef.value?.focus();
};

const scrollToMapDetail = () => {
  if (isMobile.value) {
    void openMobileDetail();
    return;
  }
  nextTick(() => {
    const reduceMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    detailHeadingRef.value?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });
};

// F59: preserva todas as ocorrências agrupadas em um mesmo pino do mapa
const handleMapMarkerClick = (payload: any) => {
  const group: ReportedIncident[] =
    Array.isArray(payload?.groupItems) && payload.groupItems.length > 0 ? payload.groupItems : payload ? [payload] : [];
  const resolved = group
    .map((raw) => {
      const id = raw?.id;
      if (!id) return null;
      return filteredPartnerIncidents.value.find((i) => i.id === id) || partnerIncidents.value.find((i) => i.id === id) || null;
    })
    .filter(Boolean) as ReportedIncident[];
  if (resolved.length === 0) return;

  mapClusterChoices.value = resolved.length > 1 ? resolved : [];
  const first = resolved[0]!;
  selectPartnerIncident(first);
  lastListFocusId = String(first.id || '');
  announceSr(
    resolved.length > 1
      ? `${resolved.length} ocorrências agrupadas neste local. Exibindo a primeira: ${formatIncidentLocation(first)}.`
      : `Ocorrência selecionada: ${formatIncidentLocation(first)}.`
  );
  if (resolved.length === 1) {
    scrollToMapDetail();
  }
};

const selectClusterIncident = (inc: ReportedIncident) => {
  selectPartnerIncident(inc);
  lastListFocusId = String(inc.id || '');
  announceSr(`Ocorrência selecionada: ${formatIncidentLocation(inc)}.`);
  scrollToMapDetail();
};

const setViewMode = (mode: ViewMode) => {
  viewMode.value = mode;
  mapClusterChoices.value = [];
  if (mode === 'pontos') mobileDetailOpen.value = false;
};

const handleCriticalPointSelect = async (sel: {
  groupBy: CriticalPointGroupBy;
  key: string;
  label: string;
  natureza: CriticalPointNatureza;
  abertas: number;
}) => {
  criticalPointFilter.value = { groupBy: sel.groupBy, key: sel.key, label: sel.label };
  denunciaFilterNatureza.value = sel.natureza;
  partnerFilterTab.value = sel.abertas > 0 ? 'pendentes' : 'resolvidas';
  viewMode.value = 'lista';
  mobileDetailOpen.value = false;
  await nextTick();
  selectedPartnerIncident.value = filteredPartnerIncidents.value[0] || null;
  const kind = sel.groupBy === 'rua' ? 'rua' : 'bairro';
  announceSr(
    `Lista filtrada pelo ${kind === 'rua' ? 'logradouro' : 'bairro'} ${sel.label}: ${baseFilteredPartnerIncidents.value.length} ocorrências.`
  );
  listHeadingRef.value?.focus();
};

// Exportação CSV
const csvCitySlug = computed(() => {
  const raw = isAdminRole.value ? denunciaFilterCidade.value : userProfile.value?.cidade || '';
  const slug = normalizeCityKey(raw).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug || 'todas';
});

const todayStamp = () => {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const incidentStatusLabel = (inc: ReportedIncident) => {
  if (isResolved(inc)) return 'corrigida';
  if (inc.em_revisao_denuncia) return 'em revisão';
  return 'aberta';
};

const buildMapLink = (inc: ReportedIncident) => {
  if (!hasPanelCoords(inc.latitude, inc.longitude) || typeof window === 'undefined') return '';
  return `${window.location.origin}/multei?lat=${Number(inc.latitude).toFixed(6)}&lng=${Number(inc.longitude).toFixed(6)}`;
};

const exportOccurrencesCsv = () => {
  const rows = sortIncidents(baseFilteredPartnerIncidents.value);
  if (rows.length === 0) return;
  const columns: CsvColumn<ReportedIncident>[] = [
    { header: 'id', value: (r) => r.id || '' },
    { header: 'data', value: (r) => formatIncidentDateTime(r.timestamp) },
    { header: 'tipo', value: (r) => categoryLabel(r) },
    { header: 'status', value: (r) => incidentStatusLabel(r) },
    { header: 'rua', value: (r) => r.rua || '' },
    { header: 'bairro', value: (r) => r.bairro || '' },
    { header: 'cidade', value: (r) => r.cidade || '' },
    { header: 'UF', value: (r) => r.estado || '' },
    { header: 'latitude', value: (r) => (Number.isFinite(Number(r.latitude)) ? Number(r.latitude) : '') },
    { header: 'longitude', value: (r) => (Number.isFinite(Number(r.longitude)) ? Number(r.longitude) : '') },
    { header: 'descrição', value: (r) => r.descricao || r.description || '' },
    { header: 'data correção', value: (r) => (isResolved(r) && r.data_resolucao ? formatDateTime(toIso(r.data_resolucao)) : '') },
    { header: 'link para o mapa', value: (r) => buildMapLink(r) }
  ];
  const csv = buildCsv(rows, columns);
  downloadCsv(`multei-ocorrencias-${csvCitySlug.value}-${todayStamp()}.csv`, csv);
  exportFeedback.value = `Arquivo CSV com ${rows.length} ${rows.length === 1 ? 'ocorrência' : 'ocorrências'} gerado.`;
  if (exportFeedbackTimer) clearTimeout(exportFeedbackTimer);
  exportFeedbackTimer = setTimeout(() => {
    exportFeedback.value = '';
    exportFeedbackTimer = null;
  }, 4000);
};

const handlePartnerResolved = async (updatedIncident: ReportedIncident) => {
  clearResolveDraft(String(updatedIncident.id || ''));
  isSelectedIncidentStale.value = false;
  staleNoticeMessage.value = '';
  const idx = partnerIncidents.value.findIndex((i) => i.id === updatedIncident.id);
  if (idx !== -1) partnerIncidents.value[idx] = updatedIncident;
  partnerFilterTab.value = 'resolvidas';
  selectedPartnerIncident.value = updatedIncident;
  partnerResolveSuccess.value =
    'Correção publicada. A ocorrência agora aparece no mapa como corrigida, com as fotos de antes e depois.';
  announceSr(partnerResolveSuccess.value);
  emit('resolution-submitted', updatedIncident);
  await focusDetailHeading();
};

const handlePartnerUnderReview = () => {
  const current = selectedPartnerIncident.value;
  if (!current) return;
  const updated = { ...current, em_revisao_denuncia: true };
  const idx = partnerIncidents.value.findIndex((i) => i.id === current.id);
  if (idx !== -1) partnerIncidents.value[idx] = updated;
  selectedPartnerIncident.value = updated;
};

watch(partnerTabBadgeCount, (count) => emit('badge-count', count), { immediate: true });

const ensureLoaded = async () => {
  if (partnerIncidents.value.length === 0) {
    await loadPartnerDenuncias();
  }
};

let livePartnerDebounceTimer: ReturnType<typeof setTimeout> | null = null;

const scheduleSilentRefresh = () => {
  if (!userProfile.value) return;
  if (isAdminRole.value && !hasLoadedPartnerIncidents.value && !props.active) {
    void loadAdminStatsSummary();
    return;
  }
  if (livePartnerDebounceTimer) clearTimeout(livePartnerDebounceTimer);
  livePartnerDebounceTimer = setTimeout(() => {
    livePartnerDebounceTimer = null;
    void loadPartnerDenuncias({ silent: true });
  }, 350);
};

const applyLiveStatsDelta = (delta: number) => {
  if (!hasLoadedPartnerIncidents.value && typeof panelStatsTotalGeral.value === 'number') {
    panelStatsTotalGeral.value = Math.max(0, panelStatsTotalGeral.value + delta);
  }
};

const applyResolutionReview = ({
  updated,
  decision,
  reviewerLabel
}: {
  updated: ResolvedIncidentPanelItem;
  decision: ResolutionReviewDecision;
  reviewerLabel: string;
}) => {
  if (updated.ocorrenciaId && partnerIncidents.value.length > 0) {
    const pIdx = partnerIncidents.value.findIndex((inc) => inc.id === updated.ocorrenciaId);
    if (pIdx !== -1) {
      if (decision === 'procedente') {
        partnerIncidents.value[pIdx] = {
          ...partnerIncidents.value[pIdx]!,
          resolvido: true,
          status_resolucao: 'resolvido',
          resolvido_em_validacao: false,
          foto_resolucao: updated.fotoUrl,
          descricao_resolucao: updated.descricao,
          data_resolucao: updated.data || updated.data_revisao,
          resolvido_por: reviewerLabel
        };
      } else {
        partnerIncidents.value[pIdx] = {
          ...partnerIncidents.value[pIdx]!,
          resolvido: false,
          status_resolucao: 'improcedente',
          resolvido_em_validacao: false,
          foto_resolucao: '',
          descricao_resolucao: '',
          data_resolucao: ''
        };
      }
    }
  }
};

const focusIncident = async (ocorrenciaId?: string) => {
  partnerFilterTab.value = 'pendentes';
  if (viewMode.value === 'pontos') viewMode.value = 'lista';
  await loadPartnerDenuncias({ silent: true });
  if (ocorrenciaId) {
    let match = pendingPartnerIncidents.value.find((i) => i.id === ocorrenciaId);
    if (!match && partnerScopedIncidents.value.some((i) => i.id === ocorrenciaId)) {
      clearDenunciaFilters();
      await nextTick();
      match = pendingPartnerIncidents.value.find((i) => i.id === ocorrenciaId);
      if (!match) {
        const resolvedMatch = resolvedPartnerIncidents.value.find((i) => i.id === ocorrenciaId);
        if (resolvedMatch) {
          partnerFilterTab.value = 'resolvidas';
          await nextTick();
          match = resolvedMatch;
        }
      }
    }
    if (match) {
      selectPartnerIncident(match);
      lastListFocusId = String(match.id || '');
      if (isMobile.value) void openMobileDetail();
      return;
    }
  }
  if (pendingPartnerIncidents.value[0]) {
    selectPartnerIncident(pendingPartnerIncidents.value[0]);
  }
};

// Atalhos globais do painel (/, J, K, N)
const focusSearch = () => {
  searchInputRef.value?.focus();
  searchInputRef.value?.select?.();
};

const selectAdjacent = (delta: 1 | -1) => {
  if (viewMode.value === 'pontos') return;
  const list = filteredPartnerIncidents.value;
  if (list.length === 0) return;
  const idx = selectedPartnerIncident.value
    ? list.findIndex((i) => i.id === selectedPartnerIncident.value?.id)
    : -1;
  const nextIdx = idx < 0 ? 0 : Math.min(list.length - 1, Math.max(0, idx + delta));
  if (nextIdx >= visibleCount.value) {
    visibleCount.value = Math.ceil((nextIdx + 1) / PAGE_SIZE) * PAGE_SIZE;
  }
  const next = list[nextIdx];
  if (next) selectPartnerIncident(next);
};

const selectNextPending = () => {
  if (viewMode.value === 'pontos') viewMode.value = 'lista';
  partnerFilterTab.value = 'pendentes';
  const next = pendingPartnerIncidents.value.find((i) => i.id !== selectedPartnerIncident.value?.id);
  if (next) selectPartnerIncident(next);
};

const clearSelection = () => {
  selectedPartnerIncident.value = null;
  mobileDetailOpen.value = false;
  mapClusterChoices.value = [];
};

const setStatsTotalGeral = (total: number | null) => {
  panelStatsTotalGeral.value = total;
};

const resetState = () => {
  partnerIncidents.value = [];
  hasLoadedPartnerIncidents.value = false;
  panelStatsTotalGeral.value = null;
  panelStatsResolvidos.value = null;
  selectedPartnerIncident.value = null;
  resolveDrafts.value = {};
  isSelectedIncidentStale.value = false;
  staleNoticeMessage.value = '';
  mapClusterChoices.value = [];
  partnerNearMeCenter.value = null;
  partnerLoadError.value = '';
  partnerResolveSuccess.value = '';
  lastUpdatedAt.value = null;
  mobileDetailOpen.value = false;
  viewMode.value = 'lista';
  visibleCount.value = PAGE_SIZE;
};

let mediaQueryList: MediaQueryList | null = null;
let tickTimer: ReturnType<typeof setInterval> | null = null;

const handleMediaChange = (e: MediaQueryListEvent | MediaQueryList) => {
  isMobile.value = e.matches;
  if (!e.matches) mobileDetailOpen.value = false;
};

const unregisterDirty = registerDirtyChecker?.('partner', () => Object.keys(resolveDrafts.value).length > 0);

onMounted(() => {
  hydrateFromRouteQuery();
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mediaQueryList = window.matchMedia(MOBILE_QUERY);
    handleMediaChange(mediaQueryList);
    mediaQueryList.addEventListener?.('change', handleMediaChange);
  }
  tickTimer = setInterval(() => {
    nowTick.value = Date.now();
  }, 60000);
});

onBeforeUnmount(() => {
  unregisterDirty?.();
  if (livePartnerDebounceTimer) {
    clearTimeout(livePartnerDebounceTimer);
    livePartnerDebounceTimer = null;
  }
  if (exportFeedbackTimer) {
    clearTimeout(exportFeedbackTimer);
    exportFeedbackTimer = null;
  }
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  mediaQueryList?.removeEventListener?.('change', handleMediaChange);
  mediaQueryList = null;
});

defineExpose({
  refresh: loadPartnerDenuncias,
  loadStatsSummary: loadAdminStatsSummary,
  ensureLoaded,
  scheduleSilentRefresh,
  applyLiveStatsDelta,
  applyResolutionReview,
  focusIncident,
  focusSearch,
  selectAdjacent,
  selectNextPending,
  clearSelection,
  clearFilters: clearDenunciaFilters,
  setStatsTotalGeral,
  resetState,
  setStatsResolvidos: (total: number | null) => {
    panelStatsResolvidos.value = total;
  },
  getLastUpdatedAt: () => lastUpdatedAt.value
});
</script>

<style scoped>
.partner-panel-header {
  flex-wrap: nowrap;
  align-items: flex-end;
}

.partner-header-text {
  flex: 1 1 auto;
  min-width: 0;
  max-width: 580px;
}

.partner-header-actions {
  align-items: center;
  flex: 0 0 auto;
  flex-wrap: nowrap;
}

/* F59: evita compressão horizontal em notebooks médios */
@media (max-width: 1180px) {
  .partner-panel-header {
    flex-wrap: wrap;
  }

  .partner-header-text {
    max-width: none;
  }

  .partner-header-actions {
    flex-wrap: wrap;
  }
}

.scope-toggle,
.view-toggle {
  display: inline-flex;
  flex-wrap: wrap;
  border: 1px solid var(--pp-border-strong);
  border-radius: var(--pp-btn-radius);
  overflow: hidden;
  background: var(--pp-surface);
}

.view-toggle {
  margin-bottom: 1rem;
}

.scope-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.48rem 0.95rem;
  border: none;
  background: transparent;
  color: var(--pp-text-primary);
  font-weight: 600;
  font-size: 0.86rem;
  cursor: pointer;
}

.scope-btn + .scope-btn {
  border-left: 1px solid var(--pp-border);
}

.scope-btn.is-active {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.scope-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

/* F27: outline interno para não ser cortado por overflow: hidden */
.scope-btn:focus-visible {
  outline: 2.5px solid var(--pp-accent);
  outline-offset: -3px;
  position: relative;
  z-index: 1;
}

.refresh-group {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.2rem;
}

.last-updated {
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--pp-text-secondary);
}

.partner-gps-alert {
  margin-bottom: 1rem;
}

.partner-filter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 195px), 1fr));
  gap: 0.8rem;
  align-items: end;
  min-width: 0;
}

.filter-footer-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-left: auto;
}

.btn-clear-all-filters {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.btn-clear-all-filters:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.cp-filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.15rem 0.25rem 0.15rem 0.75rem;
  border-radius: 9999px;
  background: var(--pp-selected-bg);
  border: 1px solid var(--pp-selected-border);
  color: var(--pp-text-primary);
  font-size: 0.82rem;
}

/* F58: alvo de toque confortável */
.cp-filter-chip-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 36px;
  border: none;
  background: transparent;
  color: var(--pp-text-primary);
  cursor: pointer;
  border-radius: 9999px;
}

.cp-filter-chip-remove:hover {
  background: var(--pp-border);
}

.report-item-btn > span {
  display: block;
}

.report-item-btn > .report-item-top,
.report-item-btn > .report-item-footer {
  display: flex;
}

.report-item-btn > .report-item-reason {
  display: -webkit-box;
}

.partner-tabpanel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}

.partner-tabpanel .report-list {
  overflow-y: visible;
}

.load-more-wrap {
  padding: 0 0.75rem 0.9rem;
  display: flex;
  justify-content: center;
}

.btn-load-more {
  width: 100%;
  justify-content: center;
}

/* F73: piso mínimo 0.75rem (12px) */
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.18rem 0.6rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
}

.status-review {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.distance-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.22rem;
  padding: 0.18rem 0.55rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  border: 1px solid var(--pp-border-strong);
}

/* Mapa + seletor de pino agrupado (F59) */
.master-detail-grid.is-map-mode {
  grid-template-columns: minmax(0, 1fr);
}

.partner-map-wrap {
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.partner-map-hint {
  margin: 0;
  font-size: 0.84rem;
  color: var(--pp-text-secondary);
}

.map-cluster-picker {
  border: 1.5px solid var(--pp-selected-border);
  background: var(--pp-surface-alt);
  border-radius: 12px;
  padding: 0.8rem 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.map-cluster-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.86rem;
  color: var(--pp-text-primary);
}

.btn-inline-clear-static {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 36px;
  border-radius: 8px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  color: var(--pp-text-secondary);
  cursor: pointer;
}

.map-cluster-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  max-height: 220px;
  overflow-y: auto;
}

.map-cluster-item-btn {
  width: 100%;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem 0.7rem;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.84rem;
  text-align: left;
  cursor: pointer;
}

.map-cluster-item-btn.is-selected {
  background: var(--pp-selected-bg);
  border-color: var(--pp-selected-border);
  font-weight: 600;
}

.map-cluster-date {
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

.map-cluster-desc {
  flex: 1 1 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.master-detail-grid.is-map-mode .master-column {
  max-height: none;
}

.detail-title {
  margin: 0 0 0.75rem;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  overflow-wrap: anywhere;
}

.detail-title:focus {
  outline: none;
}

.detail-id-actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-wrap: wrap;
}

.detail-success {
  margin-bottom: 1rem;
}

.photo-missing {
  margin: 0;
}

.staff-photo-note {
  margin: 0.5rem 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pp-amber-text);
}

.info-box-heading {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
}

.partner-info-box {
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  border-radius: 14px;
  padding: 1.05rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.partner-review-box {
  border-color: var(--pp-amber-border);
  background: var(--pp-amber-bg);
}

.partner-review-box .box-section-title,
.partner-review-box .partner-info-text {
  color: var(--pp-amber-text);
}

.partner-info-text {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.5;
  color: var(--pp-text-secondary);
}

.partner-ba-wrapper {
  margin-bottom: 1.35rem;
}

.partner-ba-before {
  border-color: var(--pp-amber-border);
}

.partner-ba-after {
  border-color: var(--pp-green-border);
}

.partner-ba-title {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
}

.partner-ba-date {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
  color: var(--pp-text-primary);
}

.partner-ba-desc {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
  overflow-wrap: anywhere;
}

.coords-details {
  font-size: 0.84rem;
}

.coords-details summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--pp-text-primary);
}

.coords-text {
  margin: 0.3rem 0 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--pp-text-secondary);
}

@media (max-width: 960px), (pointer: coarse) {
  .cp-filter-chip-remove,
  .btn-inline-clear-static {
    min-width: 44px;
    min-height: 44px;
  }
}

/* F18: oculta resumo, filtros e seletor de visão quando detalhe está aberto no celular */
@media (max-width: 960px) {
  .partner-denuncias-section.is-mobile-detail-open .partner-mobile-chrome {
    display: none;
  }

  .refresh-group {
    align-items: flex-start;
  }

  .partner-header-actions {
    width: 100%;
  }

  .scope-toggle,
  .view-toggle {
    width: 100%;
  }

  .scope-toggle .scope-btn,
  .view-toggle .scope-btn {
    flex: 1 1 auto;
    justify-content: center;
  }

  .filter-footer-actions {
    margin-left: 0;
  }
}
</style>
