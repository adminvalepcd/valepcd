<template>
  <section
    v-show="active"
    ref="rootRef"
    class="establishments-management-section"
    :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    aria-labelledby="establishments-heading"
  >
    <!-- ABA (EXCLUSIVA ADMIN): ESTABELECIMENTOS PARCEIROS -->
    <header class="panel-header">
      <div>
        <h2 id="establishments-heading" class="panel-main-title">Estabelecimentos parceiros</h2>
        <p class="panel-main-subtitle">
          Cadastre shoppings, supermercados, hospitais e outros locais parceiros com endereço e perímetro no mapa (pin + raio de 50 m a 300 m). Ocorrências registradas dentro da área disparam alerta ao vivo no painel do local com prazo de atuação no mesmo dia.
        </p>
      </div>

      <div class="users-header-actions">
        <button
          type="button"
          class="btn-new-user"
          @click="requestStartCreate"
        >
          <PanelIcon name="plus" :size="16" />
          <span>Incluir estabelecimento</span>
        </button>

        <button
          type="button"
          class="btn-refresh-list"
          :disabled="isLoading"
          @click="loadEstablishments"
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
          <strong>Erro ao carregar estabelecimentos</strong>
          <p>{{ loadError }}</p>
        </div>
      </div>
      <button type="button" class="btn-retry-load" :disabled="isLoading" @click="loadEstablishments">
        <PanelIcon name="refresh" :size="15" />
        <span>Tentar novamente</span>
      </button>
    </div>

    <div
      v-if="isLoading && establishments.length === 0"
      class="panel-skeleton-layout"
      role="status"
      aria-label="Carregando estabelecimentos parceiros"
    >
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-tabs"></div>
        <div class="panel-skeleton-line is-item"></div>
        <div class="panel-skeleton-line is-item"></div>
      </div>
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-title"></div>
        <div class="panel-skeleton-line"></div>
        <div class="panel-skeleton-line"></div>
      </div>
    </div>

    <div
      v-else
      class="master-detail-grid establishments-grid"
      :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    >
      <!-- COLUNA ESQUERDA: Lista de Estabelecimentos -->
      <aside class="master-column establishments-list-column" aria-labelledby="estab-list-title">
        <div class="users-list-header">
          <h3 id="estab-list-title" class="users-list-title">Locais cadastrados</h3>
          <span class="tab-counter tabular-nums">
            {{ filteredEstablishments.length }}<template v-if="hasActiveFilters">/{{ establishments.length }}</template>
            <span class="sr-only"> estabelecimentos</span>
          </span>
        </div>

        <div class="users-filter-bar" role="region" aria-label="Filtrar estabelecimentos">
          <div class="form-field">
            <label for="filter-estab-search" class="field-label">Buscar estabelecimento</label>
            <div class="bairro-search-wrap">
              <input
                id="filter-estab-search"
                ref="searchInputRef"
                v-model="searchQuery"
                type="search"
                placeholder="Nome, rua, bairro ou cidade"
                class="field-input filter-input-with-clear"
              />
              <button
                v-if="searchQuery"
                type="button"
                class="btn-inline-clear"
                aria-label="Limpar busca de estabelecimentos"
                @click="searchQuery = ''"
              >
                <PanelIcon name="close" :size="15" />
              </button>
            </div>
          </div>

          <div class="users-filter-row">
            <div class="form-field">
              <label for="filter-estab-status" class="field-label">Status</label>
              <select id="filter-estab-status" v-model="statusFilter" class="field-input filter-select">
                <option value="">Todos</option>
                <option value="ativo">Ativos</option>
                <option value="inativo">Inativos</option>
              </select>
            </div>
            <div class="form-field">
              <label for="filter-estab-cat" class="field-label">Categoria</label>
              <select id="filter-estab-cat" v-model="categoryFilter" class="field-input filter-select">
                <option value="">Todas</option>
                <option
                  v-for="cat in ESTABLISHMENT_CATEGORY_OPTIONS"
                  :key="cat.value"
                  :value="cat.value"
                >
                  {{ cat.label }}
                </option>
              </select>
            </div>
          </div>

          <button
            v-if="hasActiveFilters"
            type="button"
            class="btn-clear-all-filters users-clear-filters-btn"
            @click="clearFilters"
          >
            <PanelIcon name="close" :size="14" />
            <span>Limpar filtros</span>
          </button>
        </div>

        <div v-if="filteredEstablishments.length === 0" class="list-empty-state">
          <span class="empty-icon" aria-hidden="true">
            <PanelIcon :name="hasActiveFilters ? 'search' : 'store'" :size="22" />
          </span>
          <p class="empty-title">
            {{ hasActiveFilters ? 'Nenhum estabelecimento corresponde aos filtros' : 'Nenhum estabelecimento cadastrado' }}
          </p>
          <p class="empty-desc">
            {{
              hasActiveFilters
                ? 'Altere ou limpe os filtros acima para listar todos os locais.'
                : 'Use o formulário ao lado para cadastrar o primeiro estabelecimento parceiro.'
            }}
          </p>
        </div>

        <ul v-else class="report-list establishments-list">
          <li v-for="est in filteredEstablishments" :key="est.id" class="report-list-item">
            <article
              class="estab-item-card"
              :class="{
                'is-selected': editingId === est.id,
                'is-inactive': !est.ativo
              }"
            >
              <div class="report-item-top">
                <span class="estab-cat-pill">
                  <PanelIcon name="store" :size="12" />
                  <span>{{ getEstablishmentCategoryLabel(est.categoria) }}</span>
                </span>
                <span
                  class="user-status-pill"
                  :class="est.ativo ? 'status-pill-active' : 'status-pill-inactive'"
                >
                  <PanelIcon :name="est.ativo ? 'check-circle' : 'ban'" :size="12" />
                  {{ est.ativo ? 'Ativo' : 'Inativo' }}
                </span>
              </div>

              <button
                type="button"
                class="user-card-primary-btn"
                :aria-current="editingId === est.id ? 'true' : undefined"
                :data-estab-id="est.id"
                @click="requestSelect(est, { openDetail: true })"
              >
                {{ est.nome }}
              </button>

              <div class="estab-card-addr">
                <PanelIcon name="map-pin" :size="13" />
                <span>{{ formatEstabAddress(est) }}</span>
              </div>

              <div class="estab-card-meta-row">
                <span class="estab-radius-pill tabular-nums">
                  <PanelIcon name="locate" :size="12" />
                  <span>Raio de {{ est.raio_metros }} m</span>
                </span>
                <span v-if="est.pisos?.length" class="estab-floors-count-pill tabular-nums">
                  <PanelIcon name="building" :size="12" />
                  <span>{{ est.pisos.length }} {{ est.pisos.length === 1 ? 'piso' : 'pisos' }}</span>
                </span>
              </div>

              <div class="user-card-quick-actions">
                <button
                  type="button"
                  class="btn-user-quick"
                  @click="requestSelect(est, { openDetail: true })"
                >
                  <PanelIcon name="edit" :size="13" />
                  <span>Editar<span class="sr-only"> {{ est.nome }}</span></span>
                </button>
                <button
                  type="button"
                  class="btn-user-quick"
                  :disabled="isSaving"
                  @click="handleQuickToggleActive(est)"
                >
                  <PanelIcon name="power" :size="13" />
                  <span>{{ est.ativo ? 'Desativar' : 'Ativar' }}<span class="sr-only"> {{ est.nome }}</span></span>
                </button>
                <button
                  type="button"
                  class="btn-user-quick btn-user-quick-danger"
                  :disabled="isSaving"
                  @click="promptDelete(est)"
                >
                  <PanelIcon name="trash" :size="13" />
                  <span>Excluir<span class="sr-only"> {{ est.nome }}</span></span>
                </button>
              </div>
            </article>
          </li>
        </ul>
      </aside>

      <!-- COLUNA DIREITA: Formulário de Cadastro / Edição -->
      <section class="detail-column" aria-labelledby="estab-form-title">
        <button type="button" class="btn-mobile-back-list" @click="backToList">
          <PanelIcon name="arrow-left" :size="16" />
          <span>Voltar à lista</span>
        </button>

        <div class="detail-card estab-form-card">
          <div class="user-form-header">
            <div class="user-form-title-wrap">
              <h3 id="estab-form-title" ref="formHeadingRef" tabindex="-1" class="user-form-title">
                <PanelIcon :name="formMode === 'create' ? 'store' : 'edit'" :size="18" />
                <span v-if="formMode === 'create'">Incluir estabelecimento parceiro</span>
                <span v-else>Editar estabelecimento: {{ form.nome || 'Sem nome' }}</span>
              </h3>
            </div>

            <button
              v-if="formMode === 'edit'"
              type="button"
              class="btn-cancel-edit"
              @click="requestStartCreate"
            >
              <PanelIcon name="plus" :size="15" />
              <span>Incluir outro</span>
            </button>
          </div>

          <!-- Confirmação de descarte de alterações não salvas -->
          <div
            v-if="pendingNavigationAction"
            ref="discardConfirmRef"
            class="inline-warn-confirm"
            role="group"
            aria-labelledby="discard-estab-confirm-title"
            @keydown.esc.prevent="pendingNavigationAction = null"
          >
            <p id="discard-estab-confirm-title" class="delete-confirm-text">
              <PanelIcon name="alert-triangle" :size="16" />
              <span>Existem alterações não salvas no estabelecimento atual. Deseja descartá-las?</span>
            </p>
            <div class="delete-confirm-actions">
              <button
                ref="discardCancelBtnRef"
                type="button"
                class="btn-cancel-delete"
                @click="pendingNavigationAction = null"
              >
                Cancelar
              </button>
              <button type="button" class="btn-confirm-warn" @click="confirmPendingNavigation">
                Descartar alterações
              </button>
            </div>
          </div>

          <!-- Confirmação inline de exclusão -->
          <div
            v-if="estabPendingDelete"
            ref="deleteConfirmRef"
            class="inline-danger-confirm"
            role="group"
            aria-labelledby="delete-estab-confirm-title"
            @keydown.esc.prevent="estabPendingDelete = null"
          >
            <p id="delete-estab-confirm-title" class="delete-confirm-text">
              <PanelIcon name="alert-triangle" :size="16" />
              <span>
                Excluir o estabelecimento <strong>{{ estabPendingDelete.nome }}</strong>? Novas ocorrências nesse endereço deixarão de disparar alertas para este local.
              </span>
            </p>
            <div class="delete-confirm-actions">
              <button
                ref="deleteCancelBtnRef"
                type="button"
                class="btn-cancel-delete"
                :disabled="isSaving"
                @click="estabPendingDelete = null"
              >
                Cancelar
              </button>
              <button
                type="button"
                class="btn-confirm-danger"
                :disabled="isSaving"
                @click="confirmDelete"
              >
                {{ isSaving ? 'Excluindo...' : 'Excluir estabelecimento' }}
              </button>
            </div>
          </div>

          <form class="estab-crud-form" novalidate @submit.prevent>
            <div class="estab-form-grid">
              <div class="form-field is-span-2">
                <label for="estab-nome" class="field-label">Nome do estabelecimento *</label>
                <input
                  id="estab-nome"
                  ref="nomeInputRef"
                  v-model="form.nome"
                  type="text"
                  required
                  maxlength="100"
                  placeholder="Ex.: Shopping Pátio Savassi"
                  class="field-input"
                  :aria-invalid="fieldErrors.nome ? 'true' : undefined"
                  :aria-describedby="fieldErrors.nome ? 'estab-nome-error' : undefined"
                  :disabled="isSaving"
                  @input="fieldErrors.nome = ''"
                />
                <p v-if="fieldErrors.nome" id="estab-nome-error" class="field-inline-error" role="alert">
                  {{ fieldErrors.nome }}
                </p>
              </div>

              <div class="form-field">
                <label for="estab-categoria" class="field-label">Categoria *</label>
                <select
                  id="estab-categoria"
                  v-model="form.categoria"
                  class="field-input"
                  :disabled="isSaving"
                >
                  <option
                    v-for="cat in ESTABLISHMENT_CATEGORY_OPTIONS"
                    :key="cat.value"
                    :value="cat.value"
                  >
                    {{ cat.label }}
                  </option>
                </select>
              </div>

              <div class="form-field">
                <label for="estab-status" class="field-label">Monitoramento *</label>
                <select
                  id="estab-status"
                  v-model="form.ativo"
                  class="field-input"
                  :disabled="isSaving"
                >
                  <option :value="true">Ativo (recebe alertas e selo público)</option>
                  <option :value="false">Inativo (pausado)</option>
                </select>
              </div>
            </div>

            <!-- Busca de endereço e posicionamento geográfico -->
            <div class="estab-section-divider"></div>

            <div class="estab-geo-header">
              <h4 class="estab-sub-heading">Localização, endereço e perímetro de alerta</h4>
              <p class="field-helper-text">
                Busque o endereço para posicionar o pin e ajuste o raio conforme o porte do terreno e dos estacionamentos.
              </p>
            </div>

            <div class="estab-address-search-row">
              <div class="form-field estab-address-search-field">
                <label for="estab-geo-query" class="field-label">Buscar endereço no mapa</label>
                <input
                  id="estab-geo-query"
                  v-model="geoQuery"
                  type="search"
                  placeholder="Ex.: Rua Pernambuco, 1000, Savassi, Belo Horizonte"
                  class="field-input"
                  :disabled="isSearchingGeo || isSaving"
                  @keydown.enter.prevent="handleGeoSearch"
                />
              </div>
              <button
                type="button"
                class="btn-geo-search"
                :disabled="isSearchingGeo || isSaving || geoQuery.trim().length < 3"
                @click="handleGeoSearch"
              >
                <PanelIcon name="search" :size="15" />
                <span>{{ isSearchingGeo ? 'Buscando...' : 'Localizar' }}</span>
              </button>
            </div>

            <p v-if="geoSearchError" class="field-inline-error" role="alert">
              {{ geoSearchError }}
            </p>

            <ul v-if="geoResults.length > 0" class="geo-results-list" role="listbox" aria-label="Endereços encontrados">
              <li v-for="(item, idx) in geoResults" :key="`${item.latitude}_${item.longitude}_${idx}`">
                <button
                  type="button"
                  class="geo-result-btn"
                  @click="applyGeoResult(item)"
                >
                  <PanelIcon name="map-pin" :size="15" />
                  <span class="geo-result-texts">
                    <strong>{{ item.label }}</strong>
                    <span v-if="item.sublabel">{{ item.sublabel }}</span>
                  </span>
                </button>
              </li>
            </ul>

            <div class="estab-form-grid">
              <div class="form-field is-span-2">
                <label for="estab-endereco" class="field-label">Logradouro e número *</label>
                <input
                  id="estab-endereco"
                  ref="enderecoInputRef"
                  v-model="form.endereco"
                  type="text"
                  required
                  maxlength="160"
                  placeholder="Ex.: Rua Pernambuco, 1000"
                  class="field-input"
                  :aria-invalid="fieldErrors.endereco ? 'true' : undefined"
                  :disabled="isSaving"
                  @input="fieldErrors.endereco = ''"
                />
                <p v-if="fieldErrors.endereco" class="field-inline-error" role="alert">
                  {{ fieldErrors.endereco }}
                </p>
              </div>

              <div class="form-field">
                <label for="estab-bairro" class="field-label">Bairro</label>
                <input
                  id="estab-bairro"
                  v-model="form.bairro"
                  type="text"
                  maxlength="80"
                  placeholder="Ex.: Savassi"
                  class="field-input"
                  :disabled="isSaving"
                />
              </div>

              <div class="form-field">
                <label for="estab-estado" class="field-label">Estado (UF) *</label>
                <select
                  id="estab-estado"
                  ref="estadoSelectRef"
                  v-model="form.estado"
                  class="field-input"
                  required
                  :aria-invalid="fieldErrors.estado ? 'true' : undefined"
                  :disabled="isSaving"
                  @change="handleEstadoChange"
                >
                  <option value="">Selecione a UF</option>
                  <option v-for="uf in BRAZIL_STATES" :key="uf" :value="uf">
                    {{ uf }}
                  </option>
                </select>
                <p v-if="fieldErrors.estado" class="field-inline-error" role="alert">
                  {{ fieldErrors.estado }}
                </p>
              </div>

              <div class="form-field is-span-2">
                <label for="estab-cidade" class="field-label">Cidade *</label>
                <MulteiCitySearchField
                  v-model="form.cidade"
                  :uf="form.estado"
                  input-id="estab-cidade"
                  placeholder="Digite para buscar a cidade..."
                  :disabled="isSaving"
                  :allow-clear="true"
                  :required="true"
                />
                <p v-if="fieldErrors.cidade" class="field-inline-error" role="alert">
                  {{ fieldErrors.cidade }}
                </p>
              </div>
            </div>

            <!-- Controle de Raio + Prévia visual do Perímetro -->
            <div class="estab-perimeter-block">
              <div class="estab-radius-header">
                <label for="estab-radius-range" class="field-label">
                  Raio de cobertura do perímetro *
                </label>
                <strong class="estab-radius-readout tabular-nums">{{ form.raio_metros }} metros</strong>
              </div>

              <input
                id="estab-radius-range"
                v-model.number="form.raio_metros"
                type="range"
                :min="ESTABLISHMENT_RADIUS_MIN_M"
                :max="ESTABLISHMENT_RADIUS_MAX_M"
                step="10"
                class="estab-radius-slider"
                :disabled="isSaving"
              />

              <div class="estab-radius-presets" role="group" aria-label="Tamanhos sugeridos de raio">
                <button
                  v-for="preset in RADIUS_PRESETS"
                  :key="preset.value"
                  type="button"
                  class="estab-radius-preset-btn tabular-nums"
                  :class="{ 'is-active': form.raio_metros === preset.value }"
                  :disabled="isSaving"
                  @click="form.raio_metros = preset.value"
                >
                  <span>{{ preset.value }} m</span>
                  <span class="estab-preset-hint">· {{ preset.hint }}</span>
                </button>
              </div>

              <!-- Prévia visual: mapa Google interativo (com satélite, marcador arrastável e círculo real) ou grade esquemática de fallback -->
              <div class="estab-map-preview-stage">
                <template v-if="isGoogleMapReady">
                  <div
                    ref="googleMapElRef"
                    class="estab-google-map-canvas"
                    role="application"
                    aria-label="Mapa interativo do perímetro do estabelecimento. Arraste o marcador ou clique no mapa para ajustar o centro."
                  ></div>
                  <div class="estab-schematic-caption">
                    <span>
                      Arraste o marcador ou clique no mapa · Raio: <strong>{{ form.raio_metros }} m</strong> (+ 75 m se o endereço bater)
                    </span>
                    <span class="estab-coords-mono tabular-nums">{{ formatCoordPair }}</span>
                  </div>
                </template>

                <div v-else-if="isLoadingGoogleMap" class="estab-map-loading-state" role="status">
                  <span>Carregando mapa interativo para ajustar o perímetro...</span>
                </div>

                <figure v-else class="estab-schematic-figure">
                  <svg
                    viewBox="0 0 360 180"
                    class="estab-schematic-svg"
                    role="img"
                    :aria-label="`Perímetro de ${form.raio_metros} metros centrado em ${formatCoordPair}`"
                  >
                    <defs>
                      <pattern id="estab-grid-pattern" width="24" height="24" patternUnits="userSpaceOnUse">
                        <path
                          d="M 24 0 L 0 0 0 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-opacity="0.09"
                          stroke-width="1"
                        />
                      </pattern>
                    </defs>
                    <rect width="360" height="180" fill="url(#estab-grid-pattern)" />
                    <!-- Anéis de referência 100 m / 200 m / 300 m -->
                    <circle cx="180" cy="90" r="26" fill="none" stroke="currentColor" stroke-opacity="0.16" stroke-dasharray="3 3" />
                    <circle cx="180" cy="90" r="52" fill="none" stroke="currentColor" stroke-opacity="0.16" stroke-dasharray="3 3" />
                    <circle cx="180" cy="90" r="78" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-dasharray="3 3" />
                    <!-- Área ativa do raio selecionado -->
                    <circle
                      cx="180"
                      cy="90"
                      :r="schematicCircleRadiusPx"
                      class="estab-schematic-radius-circle"
                    />
                    <!-- Marcador central -->
                    <circle cx="180" cy="90" r="7" class="estab-schematic-pin-ring" />
                    <circle cx="180" cy="90" r="3.5" class="estab-schematic-pin-core" />
                    <!-- Rótulos de escala -->
                    <text x="186" y="18" class="estab-schematic-scale-text">300 m</text>
                    <text x="186" y="44" class="estab-schematic-scale-text">200 m</text>
                    <text x="186" y="69" class="estab-schematic-scale-text">100 m</text>
                  </svg>
                  <figcaption class="estab-schematic-caption">
                    <span>Área monitorada: <strong>{{ form.raio_metros }} m</strong> (+ 75 m extras se o endereço bater exatamente)</span>
                    <span class="estab-coords-mono tabular-nums">{{ formatCoordPair }}</span>
                  </figcaption>
                </figure>
              </div>

              <div class="estab-coords-grid">
                <div class="form-field">
                  <label for="estab-lat" class="field-label">Latitude *</label>
                  <input
                    id="estab-lat"
                    v-model="form.latitude"
                    type="number"
                    step="0.000001"
                    required
                    placeholder="-19.936420"
                    class="field-input estab-coord-input tabular-nums"
                    :disabled="isSaving"
                  />
                </div>
                <div class="form-field">
                  <label for="estab-lng" class="field-label">Longitude *</label>
                  <input
                    id="estab-lng"
                    v-model="form.longitude"
                    type="number"
                    step="0.000001"
                    required
                    placeholder="-43.934850"
                    class="field-input estab-coord-input tabular-nums"
                    :disabled="isSaving"
                  />
                </div>
              </div>
              <p v-if="fieldErrors.coords" class="field-inline-error" role="alert">
                {{ fieldErrors.coords }}
              </p>
            </div>

            <!-- Pisos e setores do estabelecimento (também editáveis pela parceria no painel dela) -->
            <div class="estab-floors-admin-block">
              <div class="estab-geo-header">
                <h4 class="estab-sub-heading">Pisos e setores (opcional)</h4>
                <p class="field-helper-text">
                  Quando o cidadão confirmar que está neste estabelecimento, poderá escolher o piso abaixo. A própria parceria também pode gerenciar essa lista no painel dela.
                </p>
              </div>

              <div class="estab-address-search-row">
                <div class="form-field estab-address-search-field">
                  <label for="admin-estab-floor-input" class="field-label">Adicionar piso</label>
                  <input
                    id="admin-estab-floor-input"
                    v-model="adminNewFloorInput"
                    type="text"
                    :maxlength="MAX_ESTABLISHMENT_FLOOR_LABEL_LEN"
                    placeholder="Ex.: Estacionamento G1, Piso L2, Subsolo"
                    class="field-input"
                    :disabled="isSaving"
                    @keydown.enter.prevent="addAdminFloor(adminNewFloorInput)"
                  />
                </div>
                <button
                  type="button"
                  class="btn-geo-search"
                  :disabled="isSaving || !adminNewFloorInput.trim()"
                  @click="addAdminFloor(adminNewFloorInput)"
                >
                  <PanelIcon name="plus" :size="15" />
                  <span>Adicionar</span>
                </button>
              </div>

              <ul v-if="form.pisos.length > 0" class="estab-admin-floors-list" aria-label="Pisos cadastrados">
                <li v-for="(floor, idx) in form.pisos" :key="floor" class="estab-admin-floor-chip">
                  <span>{{ floor }}</span>
                  <button
                    type="button"
                    class="estab-admin-floor-remove"
                    :aria-label="`Remover piso ${floor}`"
                    :disabled="isSaving"
                    @click="removeAdminFloor(idx)"
                  >
                    <PanelIcon name="close" :size="12" />
                  </button>
                </li>
              </ul>
            </div>

            <p v-if="feedbackError" class="login-error-alert" role="alert">
              {{ feedbackError }}
            </p>
            <div v-if="feedbackSuccess" class="user-success-alert" role="status">
              <p class="user-feedback-text">
                <PanelIcon name="check-circle" :size="16" />
                <span>{{ feedbackSuccess }}</span>
              </p>
            </div>

            <div class="estab-form-actions">
              <button
                type="button"
                class="btn-save-user"
                :disabled="isSaving"
                @click="handleSave"
              >
                <PanelIcon name="save" :size="16" />
                <span>
                  {{
                    isSaving
                      ? 'Salvando...'
                      : formMode === 'create'
                        ? 'Cadastrar estabelecimento'
                        : 'Salvar alterações'
                  }}
                </span>
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { BRAZIL_STATES } from '~/services/ibgeService';
import {
  searchAddresses,
  getAddressDetailsFromCoords,
  normalizeState,
  type GeoSearchResult
} from '~/services/geoService';
import {
  fetchEstablishmentsFromFirebase,
  createEstablishmentInFirebase,
  updateEstablishmentInFirebase,
  toggleEstablishmentActiveInFirebase,
  deleteEstablishmentInFirebase,
  MOCK_BH_DEFAULT_CENTER,
  type PartnerEstablishment
} from '~/services/firebaseService';
import {
  ESTABLISHMENT_CATEGORY_OPTIONS,
  ESTABLISHMENT_RADIUS_MIN_M,
  ESTABLISHMENT_RADIUS_MAX_M,
  ESTABLISHMENT_RADIUS_DEFAULT_M,
  MAX_ESTABLISHMENT_FLOOR_LABEL_LEN,
  sanitizeEstablishmentFloors,
  sanitizeEstablishmentFloorLabel,
  getEstablishmentCategoryLabel,
  clampEstablishmentRadius,
  type EstablishmentCategory
} from '~/utils/multeiEstablishments';
import {
  useMulteiPanelShared,
  normalizePanelSearch,
  hasPanelCoords
} from '~/composables/useMulteiPanelShared';
import PanelIcon from './PanelIcon.vue';

const props = defineProps<{
  active: boolean;
}>();

const emit = defineEmits<{
  (e: 'establishments-count', count: number): void;
  (e: 'establishments-updated'): void;
}>();

const { userProfile, announceSr, registerDirtyChecker } = useMulteiPanelShared();

const RADIUS_PRESETS = [
  { value: 80, hint: 'loja / clínica' },
  { value: 150, hint: 'shopping médio' },
  { value: 220, hint: 'grande complexo' },
  { value: 300, hint: 'campus / aeroporto' }
] as const;

const MOBILE_QUERY = '(max-width: 960px)';
const rootRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const formHeadingRef = ref<HTMLElement | null>(null);
const nomeInputRef = ref<HTMLInputElement | null>(null);
const enderecoInputRef = ref<HTMLInputElement | null>(null);
const estadoSelectRef = ref<HTMLSelectElement | null>(null);
const discardConfirmRef = ref<HTMLElement | null>(null);
const discardCancelBtnRef = ref<HTMLButtonElement | null>(null);
const deleteConfirmRef = ref<HTMLElement | null>(null);
const deleteCancelBtnRef = ref<HTMLButtonElement | null>(null);
const googleMapElRef = ref<HTMLElement | null>(null);

const isMobile = ref(false);
const mobileDetailOpen = ref(false);
let mobileMql: MediaQueryList | null = null;

const establishments = ref<PartnerEstablishment[]>([]);
const hasLoadedOnce = ref(false);
const isLoading = ref(false);
const loadError = ref('');
const isSaving = ref(false);
const feedbackError = ref('');
const feedbackSuccess = ref('');

const searchQuery = ref('');
const statusFilter = ref<'' | 'ativo' | 'inativo'>('');
const categoryFilter = ref<'' | EstablishmentCategory>('');

const formMode = ref<'create' | 'edit'>('create');
const editingId = ref<string | null>(null);
const estabPendingDelete = ref<PartnerEstablishment | null>(null);
const pendingNavigationAction = ref<(() => void) | null>(null);

const geoQuery = ref('');
const isSearchingGeo = ref(false);
const geoSearchError = ref('');
const geoResults = ref<GeoSearchResult[]>([]);
const adminNewFloorInput = ref('');

interface EstabFormState {
  nome: string;
  categoria: EstablishmentCategory;
  endereco: string;
  bairro: string;
  cidade: string;
  estado: string;
  latitude: number | string;
  longitude: number | string;
  raio_metros: number;
  pisos: string[];
  ativo: boolean;
}

const createEmptyForm = (): EstabFormState => ({
  nome: '',
  categoria: 'shopping',
  endereco: '',
  bairro: '',
  cidade: '',
  estado: '',
  latitude: MOCK_BH_DEFAULT_CENTER.latitude,
  longitude: MOCK_BH_DEFAULT_CENTER.longitude,
  raio_metros: ESTABLISHMENT_RADIUS_DEFAULT_M,
  pisos: [],
  ativo: true
});

const addAdminFloor = (raw: string) => {
  const clean = sanitizeEstablishmentFloorLabel(raw);
  if (!clean) return;
  form.value.pisos = sanitizeEstablishmentFloors([...form.value.pisos, clean]);
  if (raw === adminNewFloorInput.value) adminNewFloorInput.value = '';
};

const removeAdminFloor = (idx: number) => {
  form.value.pisos = form.value.pisos.filter((_, i) => i !== idx);
};

const form = ref<EstabFormState>(createEmptyForm());
const savedSnapshot = ref<string>(JSON.stringify(createEmptyForm()));

const fieldErrors = ref({
  nome: '',
  endereco: '',
  estado: '',
  cidade: '',
  coords: ''
});

const clearFieldErrors = () => {
  fieldErrors.value = { nome: '', endereco: '', estado: '', cidade: '', coords: '' };
};

const isFormDirty = computed(() => JSON.stringify(form.value) !== savedSnapshot.value);
const hasActiveFilters = computed(() =>
  Boolean(searchQuery.value.trim() || statusFilter.value || categoryFilter.value)
);

const clearFilters = () => {
  searchQuery.value = '';
  statusFilter.value = '';
  categoryFilter.value = '';
};

const filteredEstablishments = computed(() => {
  const q = normalizePanelSearch(searchQuery.value);
  return establishments.value.filter((est) => {
    if (statusFilter.value === 'ativo' && !est.ativo) return false;
    if (statusFilter.value === 'inativo' && est.ativo) return false;
    if (categoryFilter.value && est.categoria !== categoryFilter.value) return false;
    if (q) {
      const hay = normalizePanelSearch(
        [est.nome, est.endereco, est.bairro, est.cidade, est.estado].filter(Boolean).join(' ')
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });
});

const formatEstabAddress = (est: PartnerEstablishment): string => {
  const street = [est.endereco, est.bairro].filter(Boolean).join(' - ');
  const city = [est.cidade, est.estado].filter(Boolean).join('/');
  return [street, city].filter(Boolean).join(' · ') || 'Endereço não informado';
};

const formatCoordPair = computed(() => {
  if (!hasPanelCoords(form.value.latitude, form.value.longitude)) return 'Coordenadas não definidas';
  return `${Number(form.value.latitude).toFixed(5)}, ${Number(form.value.longitude).toFixed(5)}`;
});

const schematicCircleRadiusPx = computed(() => {
  const r = clampEstablishmentRadius(form.value.raio_metros);
  return Math.round((r / ESTABLISHMENT_RADIUS_MAX_M) * 78);
});

// Mapa Google interativo (carrega a API sob demanda usando a mesma chave pública do Multei; cai na prévia SVG só se indisponível)
const runtimeConfig = useRuntimeConfig();
const GOOGLE_MAPS_CALLBACK = '__multeiGoogleMapsInit';
const isGoogleMapReady = ref(false);
const isLoadingGoogleMap = ref(false);
let gMap: any = null;
let gMarker: any = null;
let gCircle: any = null;
let geoApplySeq = 0;

const loadGoogleMapsApi = (): Promise<void> => {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'));
  const win = window as any;

  const ensureMapLibraries = async () => {
    const g = win.google?.maps;
    if (!g) throw new Error('Google Maps indisponível.');
    if ((!g.Map || !g.Circle) && typeof g.importLibrary === 'function') {
      await g.importLibrary('maps');
    }
    if (!g.Marker && typeof g.importLibrary === 'function') {
      await g.importLibrary('marker').catch(() => {});
    }
  };

  if (win.google?.maps) {
    return ensureMapLibraries();
  }

  if (win.__googleMapsLoaderPromise) {
    return Promise.resolve(win.__googleMapsLoaderPromise).then(ensureMapLibraries);
  }

  const apiKey = String(runtimeConfig.public.googleMapsApiKey || '').trim();
  if (!apiKey) {
    return Promise.reject(new Error('Chave do Google Maps não configurada neste ambiente.'));
  }

  win.__googleMapsLoaderPromise = new Promise<void>((resolve, reject) => {
    const existingScript = document.getElementById('google-maps-script') as HTMLScriptElement | null;
    if (existingScript) {
      const checkInterval = window.setInterval(() => {
        if (win.google?.maps) {
          window.clearInterval(checkInterval);
          resolve();
        }
      }, 100);
      window.setTimeout(() => {
        window.clearInterval(checkInterval);
        if (win.google?.maps) resolve();
        else reject(new Error('Tempo esgotado ao carregar o Google Maps.'));
      }, 12000);
      return;
    }

    win[GOOGLE_MAPS_CALLBACK] = () => {
      delete win[GOOGLE_MAPS_CALLBACK];
      resolve();
    };
    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=geocoding&v=quarterly&loading=async&callback=${GOOGLE_MAPS_CALLBACK}`;
    script.async = true;
    script.onerror = () => {
      win.__googleMapsLoaderPromise = null;
      reject(new Error('Não foi possível carregar o Google Maps.'));
    };
    document.head.appendChild(script);
  });

  return Promise.resolve(win.__googleMapsLoaderPromise).then(ensureMapLibraries);
};

const fitCircleBounds = () => {
  if (!gMap || !gCircle) return;
  const bounds = gCircle.getBounds?.();
  if (!bounds) return;
  gMap.fitBounds(bounds, 28);
  const g = (window as any).google?.maps;
  if (g?.event?.addListenerOnce) {
    g.event.addListenerOnce(gMap, 'idle', () => {
      const z = gMap?.getZoom?.();
      if (typeof z === 'number' && z > 18) gMap.setZoom(18);
    });
  }
};

const syncGoogleMapOverlay = (fitBounds = false) => {
  if (!gMap || !gMarker || !gCircle) return;
  if (!hasPanelCoords(form.value.latitude, form.value.longitude)) return;
  const pos = { lat: Number(form.value.latitude), lng: Number(form.value.longitude) };
  gMarker.setPosition(pos);
  gCircle.setCenter(pos);
  gCircle.setRadius(clampEstablishmentRadius(form.value.raio_metros));
  if (fitBounds) {
    fitCircleBounds();
  } else {
    gMap.panTo(pos);
  }
};

const tryMountGoogleMap = async () => {
  if (typeof window === 'undefined' || !props.active) return;
  if (!gMap && !isGoogleMapReady.value) {
    isLoadingGoogleMap.value = true;
  }
  try {
    await loadGoogleMapsApi();
  } catch {
    isLoadingGoogleMap.value = false;
    isGoogleMapReady.value = false;
    return;
  }

  const g = (window as any).google?.maps;
  if (!g?.Map || !g?.Marker || !g?.Circle) {
    isLoadingGoogleMap.value = false;
    isGoogleMapReady.value = false;
    return;
  }

  isGoogleMapReady.value = true;
  isLoadingGoogleMap.value = false;
  await nextTick();
  if (!googleMapElRef.value) return;

  const center = hasPanelCoords(form.value.latitude, form.value.longitude)
    ? { lat: Number(form.value.latitude), lng: Number(form.value.longitude) }
    : { lat: MOCK_BH_DEFAULT_CENTER.latitude, lng: MOCK_BH_DEFAULT_CENTER.longitude };

  if (!gMap) {
    gMap = new g.Map(googleMapElRef.value, {
      center,
      zoom: 16,
      mapTypeControl: true,
      mapTypeControlOptions: {
        position: g.ControlPosition?.TOP_RIGHT
      },
      streetViewControl: false,
      fullscreenControl: false
    });
    gMarker = new g.Marker({ position: center, map: gMap, draggable: true });
    gCircle = new g.Circle({
      map: gMap,
      center,
      radius: clampEstablishmentRadius(form.value.raio_metros),
      fillColor: '#86007D',
      fillOpacity: 0.16,
      strokeColor: '#86007D',
      strokeOpacity: 0.85,
      strokeWeight: 2
    });
    gMarker.addListener('dragend', () => {
      const p = gMarker.getPosition();
      if (!p) return;
      form.value.latitude = Number(p.lat().toFixed(6));
      form.value.longitude = Number(p.lng().toFixed(6));
      fieldErrors.value.coords = '';
    });
    gMap.addListener('click', (evt: any) => {
      if (!evt?.latLng) return;
      form.value.latitude = Number(evt.latLng.lat().toFixed(6));
      form.value.longitude = Number(evt.latLng.lng().toFixed(6));
      fieldErrors.value.coords = '';
    });
    fitCircleBounds();
  } else {
    g.event?.trigger?.(gMap, 'resize');
    syncGoogleMapOverlay(true);
  }
};

watch(
  () => [form.value.latitude, form.value.longitude],
  () => {
    syncGoogleMapOverlay(false);
  }
);

watch(
  () => form.value.raio_metros,
  () => {
    syncGoogleMapOverlay(true);
  }
);

watch(
  () => props.active,
  (isActive) => {
    if (isActive) {
      void ensureLoaded();
      void tryMountGoogleMap();
    }
  }
);

const openMobileDetail = async () => {
  if (!isMobile.value) return;
  mobileDetailOpen.value = true;
  await nextTick();
  void tryMountGoogleMap();
  formHeadingRef.value?.focus();
};

const backToList = async () => {
  mobileDetailOpen.value = false;
  await nextTick();
  searchInputRef.value?.focus();
};

const setSnapshot = (state: EstabFormState) => {
  savedSnapshot.value = JSON.stringify(state);
};

const loadEstablishments = async () => {
  if (!userProfile.value || userProfile.value.role !== 'admin') return;
  isLoading.value = true;
  loadError.value = '';
  try {
    establishments.value = await fetchEstablishmentsFromFirebase();
    hasLoadedOnce.value = true;
    emit('establishments-count', establishments.value.length);
  } catch {
    loadError.value = 'Não foi possível carregar os estabelecimentos parceiros. Tente novamente.';
  } finally {
    isLoading.value = false;
  }
};

const ensureLoaded = async () => {
  if (!hasLoadedOnce.value) {
    await loadEstablishments();
  }
};

const startCreate = (opts?: { openDetail?: boolean }) => {
  geoApplySeq++;
  formMode.value = 'create';
  editingId.value = null;
  estabPendingDelete.value = null;
  pendingNavigationAction.value = null;
  clearFieldErrors();
  feedbackError.value = '';
  feedbackSuccess.value = '';
  geoQuery.value = '';
  geoResults.value = [];
  geoSearchError.value = '';
  const empty = createEmptyForm();
  form.value = empty;
  setSnapshot(empty);
  if (gMap) {
    void nextTick(() => syncGoogleMapOverlay(true));
  } else if (props.active) {
    void tryMountGoogleMap();
  }
  if (opts?.openDetail) void openMobileDetail();
};

const selectForEdit = (est: PartnerEstablishment, opts?: { openDetail?: boolean }) => {
  geoApplySeq++;
  formMode.value = 'edit';
  editingId.value = est.id;
  estabPendingDelete.value = null;
  pendingNavigationAction.value = null;
  clearFieldErrors();
  feedbackError.value = '';
  feedbackSuccess.value = '';
  geoResults.value = [];
  geoSearchError.value = '';
  const uf = String(est.estado || '').trim().toUpperCase();
  const next: EstabFormState = {
    nome: est.nome || '',
    categoria: est.categoria || 'shopping',
    endereco: est.endereco || '',
    bairro: est.bairro || '',
    cidade: est.cidade || '',
    estado: (BRAZIL_STATES as readonly string[]).includes(uf) ? uf : '',
    latitude: est.latitude,
    longitude: est.longitude,
    raio_metros: clampEstablishmentRadius(est.raio_metros),
    pisos: sanitizeEstablishmentFloors(est.pisos),
    ativo: est.ativo !== false
  };
  adminNewFloorInput.value = '';
  form.value = next;
  setSnapshot(next);
  geoQuery.value = [est.endereco, est.bairro, est.cidade].filter(Boolean).join(', ');
  if (gMap) {
    void nextTick(() => syncGoogleMapOverlay(true));
  } else if (props.active) {
    void tryMountGoogleMap();
  }
  if (opts?.openDetail) void openMobileDetail();
};

const runWithDirtyGuard = async (action: () => void) => {
  if (!isFormDirty.value) {
    action();
    return;
  }
  pendingNavigationAction.value = action;
  if (isMobile.value) mobileDetailOpen.value = true;
  await nextTick();
  discardConfirmRef.value?.scrollIntoView({ block: 'nearest' });
  discardCancelBtnRef.value?.focus();
};

const confirmPendingNavigation = () => {
  const fn = pendingNavigationAction.value;
  pendingNavigationAction.value = null;
  fn?.();
};

const requestStartCreate = () => {
  void runWithDirtyGuard(() => startCreate({ openDetail: true }));
};

const requestSelect = (est: PartnerEstablishment, opts?: { openDetail?: boolean }) => {
  if (formMode.value === 'edit' && editingId.value === est.id) {
    if (opts?.openDetail) void openMobileDetail();
    return;
  }
  void runWithDirtyGuard(() => selectForEdit(est, opts));
};

const handleEstadoChange = () => {
  form.value.cidade = '';
  fieldErrors.value.estado = '';
  fieldErrors.value.cidade = '';
};

const handleGeoSearch = async () => {
  const q = geoQuery.value.trim();
  if (q.length < 3 || isSearchingGeo.value) return;
  isSearchingGeo.value = true;
  geoSearchError.value = '';
  geoResults.value = [];
  try {
    const results = await searchAddresses(q);
    geoResults.value = results.slice(0, 5);
    if (geoResults.value.length === 0) {
      geoSearchError.value =
        'Nenhum endereço encontrado. Você pode preencher os campos e informar latitude/longitude manualmente.';
    }
  } catch {
    geoSearchError.value = 'Não foi possível consultar o endereço agora. Tente novamente.';
  } finally {
    isSearchingGeo.value = false;
  }
};

const applyGeoResult = async (item: GeoSearchResult) => {
  const seq = ++geoApplySeq;
  const labelParts = String(item.label || '')
    .split(' - ')
    .map((part) => part.trim())
    .filter(Boolean);
  const streetFromFields = [item.rua, item.numero].filter(Boolean).join(', ').trim();
  const street = streetFromFields || labelParts[0] || '';
  const bairroFromLabel = labelParts.length > 1 ? labelParts[1] : '';
  const initialBairro = String(item.bairro || '').trim() || bairroFromLabel;

  if (street) form.value.endereco = street;
  form.value.bairro = initialBairro;
  if (item.estado) {
    const uf = (normalizeState(item.estado) || item.estado).trim().toUpperCase();
    if ((BRAZIL_STATES as readonly string[]).includes(uf)) {
      form.value.estado = uf;
    }
  }
  if (item.cidade) form.value.cidade = item.cidade;

  const lat = Number(Number(item.latitude).toFixed(6));
  const lng = Number(Number(item.longitude).toFixed(6));
  form.value.latitude = lat;
  form.value.longitude = lng;
  geoResults.value = [];
  clearFieldErrors();
  announceSr(`Localização definida para ${form.value.endereco || item.label}.`);

  if (gMap) {
    void nextTick(() => syncGoogleMapOverlay(true));
  } else {
    void tryMountGoogleMap();
  }

  // Se o provedor de busca não retornou o bairro (ou cidade/UF/rua), complementa via geocodificação reversa
  if (!form.value.bairro || !form.value.cidade || !form.value.estado || !form.value.endereco) {
    try {
      const details = await getAddressDetailsFromCoords(lat, lng);
      if (seq !== geoApplySeq) return;
      if (!form.value.bairro && details.bairro) {
        form.value.bairro = details.bairro;
      }
      if (!form.value.endereco && details.rua) {
        form.value.endereco = details.rua;
      }
      if (!form.value.estado && details.estado) {
        const uf = (normalizeState(details.estado) || details.estado).trim().toUpperCase();
        if ((BRAZIL_STATES as readonly string[]).includes(uf)) {
          form.value.estado = uf;
        }
      }
      if (!form.value.cidade && details.cidade) {
        form.value.cidade = details.cidade;
      }
    } catch {
      // Fallback silencioso: usuário pode preencher manualmente se desejar
    }
  }
};

const validateForm = async (): Promise<boolean> => {
  clearFieldErrors();
  let firstInvalid: HTMLElement | null = null;
  if (form.value.nome.trim().length < 2) {
    fieldErrors.value.nome = 'Informe o nome do estabelecimento (mínimo 2 caracteres).';
    firstInvalid = firstInvalid || nomeInputRef.value;
  }
  if (form.value.endereco.trim().length < 4) {
    fieldErrors.value.endereco = 'Informe o logradouro e número do estabelecimento.';
    firstInvalid = firstInvalid || enderecoInputRef.value;
  }
  if (!form.value.estado) {
    fieldErrors.value.estado = 'Selecione a UF.';
    firstInvalid = firstInvalid || estadoSelectRef.value;
  }
  if (!form.value.cidade.trim()) {
    fieldErrors.value.cidade = 'Informe a cidade.';
    firstInvalid = firstInvalid || document.getElementById('estab-cidade');
  }
  if (!hasPanelCoords(form.value.latitude, form.value.longitude)) {
    fieldErrors.value.coords = 'Informe latitude e longitude válidas.';
    firstInvalid = firstInvalid || document.getElementById('estab-lat');
  }

  if (firstInvalid) {
    await nextTick();
    firstInvalid.focus();
    return false;
  }
  return true;
};

const handleSave = async () => {
  if (isSaving.value) return;
  feedbackError.value = '';
  feedbackSuccess.value = '';
  if (!(await validateForm())) return;

  isSaving.value = true;
  try {
    const payload = {
      nome: form.value.nome.trim(),
      categoria: form.value.categoria,
      endereco: form.value.endereco.trim(),
      bairro: form.value.bairro.trim(),
      cidade: form.value.cidade.trim(),
      estado: form.value.estado.trim().toUpperCase(),
      latitude: Number(form.value.latitude),
      longitude: Number(form.value.longitude),
      raio_metros: clampEstablishmentRadius(form.value.raio_metros),
      pisos: sanitizeEstablishmentFloors(form.value.pisos),
      ativo: Boolean(form.value.ativo)
    };

    if (formMode.value === 'create') {
      const created = await createEstablishmentInFirebase(payload);
      await loadEstablishments();
      selectForEdit(created);
      feedbackSuccess.value = `Estabelecimento "${created.nome}" cadastrado com raio de ${created.raio_metros} m.`;
      announceSr(feedbackSuccess.value);
    } else if (editingId.value) {
      const updated = await updateEstablishmentInFirebase(editingId.value, payload);
      await loadEstablishments();
      selectForEdit(updated);
      feedbackSuccess.value = `Alterações em "${updated.nome}" salvas.`;
      announceSr(feedbackSuccess.value);
    }
    emit('establishments-updated');
  } catch (err: any) {
    feedbackError.value = err?.message || 'Não foi possível salvar o estabelecimento.';
  } finally {
    isSaving.value = false;
  }
};

const handleQuickToggleActive = async (est: PartnerEstablishment) => {
  if (isSaving.value) return;
  isSaving.value = true;
  feedbackError.value = '';
  try {
    const nextActive = !est.ativo;
    await toggleEstablishmentActiveInFirebase(est.id, nextActive);
    await loadEstablishments();
    if (editingId.value === est.id) {
      form.value.ativo = nextActive;
      setSnapshot(form.value);
    }
    feedbackSuccess.value = nextActive
      ? `"${est.nome}" reativado para alertas ao vivo.`
      : `"${est.nome}" pausado.`;
    announceSr(feedbackSuccess.value);
    emit('establishments-updated');
  } catch (err: any) {
    feedbackError.value = err?.message || 'Não foi possível alterar o status.';
  } finally {
    isSaving.value = false;
  }
};

const promptDelete = async (est: PartnerEstablishment) => {
  estabPendingDelete.value = est;
  if (isMobile.value) mobileDetailOpen.value = true;
  await nextTick();
  deleteConfirmRef.value?.scrollIntoView({ block: 'nearest' });
  deleteCancelBtnRef.value?.focus();
};

const confirmDelete = async () => {
  const target = estabPendingDelete.value;
  if (!target || isSaving.value) return;
  isSaving.value = true;
  feedbackError.value = '';
  try {
    await deleteEstablishmentInFirebase(target.id);
    estabPendingDelete.value = null;
    if (editingId.value === target.id) {
      startCreate();
    }
    await loadEstablishments();
    feedbackSuccess.value = `Estabelecimento "${target.nome}" excluído.`;
    announceSr(feedbackSuccess.value);
    emit('establishments-updated');
  } catch (err: any) {
    feedbackError.value = err?.message || 'Não foi possível excluir o estabelecimento.';
  } finally {
    isSaving.value = false;
  }
};

const resetState = () => {
  establishments.value = [];
  hasLoadedOnce.value = false;
  loadError.value = '';
  startCreate();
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
  unregisterDirty = registerDirtyChecker?.('estabelecimentos', () => isFormDirty.value) || null;
  if (props.active) {
    void ensureLoaded();
    void tryMountGoogleMap();
  }
});

onBeforeUnmount(() => {
  unregisterDirty?.();
  gMarker?.setMap?.(null);
  gCircle?.setMap?.(null);
  gMap = null;
  gMarker = null;
  gCircle = null;
});

defineExpose({
  ensureLoaded,
  refresh: loadEstablishments,
  resetState
});
</script>

<style scoped>
.establishments-management-section {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.btn-new-user {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.5rem 1.05rem;
  border-radius: var(--pp-btn-radius, 10px);
  border: 1px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-new-user:hover {
  background: var(--pp-accent-hover);
  border-color: var(--pp-accent-hover);
}

.users-list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.25rem 0 0.65rem;
  border-bottom: 1px solid var(--pp-border);
}

.users-list-title {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.users-filter-bar {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.users-filter-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

.user-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.16rem 0.55rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
}

.status-pill-active {
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.status-pill-inactive {
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
  border: 1px solid var(--pp-red-border);
}

.user-card-primary-btn {
  display: block;
  width: 100%;
  margin: 0.3rem 0 0.1rem;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--pp-text-primary);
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

.user-card-quick-actions {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding-top: 0.55rem;
  border-top: 1px dashed var(--pp-border);
}

.btn-user-quick {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 36px;
  padding: 0.3rem 0.68rem;
  border-radius: 8px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-user-quick:hover:not(:disabled) {
  background: var(--pp-surface-hover);
}

.btn-user-quick:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-user-quick-danger {
  border-color: var(--pp-red-border);
  color: var(--pp-red-text);
  background: var(--pp-red-bg);
}

.user-form-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  padding-bottom: 0.9rem;
  border-bottom: 1px solid var(--pp-border);
}

.user-form-title {
  margin: 0;
  font-size: 1.12rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.field-helper-text {
  margin: 0.1rem 0 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
}

.field-inline-error {
  margin: 0.15rem 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pp-red-text);
}

.inline-warn-confirm {
  padding: 0.95rem 1.05rem;
  border-radius: 12px;
  background: var(--pp-amber-bg);
  border: 1.5px solid var(--pp-amber-border);
  color: var(--pp-amber-text);
}

.delete-confirm-text {
  margin: 0 0 0.7rem;
  font-size: 0.88rem;
  line-height: 1.45;
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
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
  border-radius: var(--pp-btn-radius, 10px);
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

.btn-save-user {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.65rem 1.35rem;
  border-radius: var(--pp-btn-radius, 10px);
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

.establishments-grid {
  display: grid;
  grid-template-columns: minmax(300px, 370px) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.establishments-list-column {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1rem;
}

.estab-item-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.95rem 1rem;
  border-radius: 12px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.estab-item-card:hover {
  border-color: var(--pp-border-strong);
}

.estab-item-card.is-selected {
  border-color: var(--pp-selected-border);
  background: var(--pp-selected-bg);
}

.estab-item-card.is-inactive {
  opacity: 0.78;
}

.estab-cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: rgba(57, 87, 128, 0.12);
  color: #395780;
}

:global(.painel-page.theme-dark .estab-cat-pill),
:global([data-theme="dark"] .painel-page .estab-cat-pill) {
  background: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
}

.estab-card-addr {
  display: flex;
  align-items: flex-start;
  gap: 0.35rem;
  font-size: 0.83rem;
  color: var(--pp-text-secondary);
  line-height: 1.4;
}

.estab-card-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.estab-radius-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--pp-accent-ink);
}

.estab-floors-count-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.estab-floors-admin-block {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 0.25rem;
}

.estab-admin-floors-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.estab-admin-floor-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.28rem 0.4rem 0.28rem 0.7rem;
  border-radius: 9999px;
  font-size: 0.8rem;
  font-weight: 600;
  background: rgba(57, 87, 128, 0.12);
  color: #395780;
  border: 1px solid rgba(57, 87, 128, 0.28);
}

:global(.painel-page.theme-dark .estab-admin-floor-chip),
:global([data-theme="dark"] .painel-page .estab-admin-floor-chip) {
  background: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
  border-color: rgba(208, 228, 255, 0.32);
}

.estab-admin-floor-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.estab-form-card {
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.estab-crud-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.estab-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

.estab-form-grid .is-span-2 {
  grid-column: 1 / -1;
}

.estab-section-divider {
  height: 1px;
  background: var(--pp-border);
  margin: 0.25rem 0;
}

.estab-geo-header {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.estab-sub-heading {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.estab-address-search-row {
  display: flex;
  align-items: flex-end;
  gap: 0.65rem;
}

.estab-address-search-field {
  flex: 1 1 auto;
  min-width: 0;
}

.btn-geo-search {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 1.1rem;
  border-radius: 10px;
  border: 1.5px solid var(--pp-accent-ink);
  background: transparent;
  color: var(--pp-accent-ink);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-geo-search:hover:not(:disabled) {
  background: var(--pp-selected-bg);
}

.btn-geo-search:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.geo-results-list {
  list-style: none;
  margin: 0;
  padding: 0.35rem;
  border-radius: 12px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface-alt);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.geo-result-btn {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  text-align: left;
  padding: 0.6rem 0.75rem;
  min-height: 44px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--pp-text-primary);
  cursor: pointer;
}

.geo-result-btn:hover {
  background: var(--pp-selected-bg);
}

.geo-result-texts {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.85rem;
}

.geo-result-texts span {
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

.estab-perimeter-block {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem 1.1rem;
  border-radius: 12px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
}

.estab-radius-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.estab-radius-readout {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--pp-accent-ink);
}

.estab-radius-slider {
  width: 100%;
  accent-color: #86007d;
  cursor: pointer;
}

:global(.painel-page.theme-dark .estab-radius-slider),
:global([data-theme="dark"] .painel-page .estab-radius-slider) {
  accent-color: #f687d4;
}

.estab-radius-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.estab-radius-preset-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 36px;
  padding: 0.35rem 0.75rem;
  border-radius: 9999px;
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.estab-radius-preset-btn.is-active {
  border-color: var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

:global(.painel-page.theme-dark .estab-radius-preset-btn.is-active),
:global([data-theme="dark"] .painel-page .estab-radius-preset-btn.is-active) {
  border-color: #f687d4;
  background: #f687d4;
  color: #0f121a;
}

.estab-preset-hint {
  font-weight: 400;
  opacity: 0.85;
}

.estab-map-preview-stage {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
}

.estab-google-map-canvas {
  width: 100%;
  height: 300px;
}

.estab-map-loading-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  padding: 1rem;
  text-align: center;
  font-size: 0.86rem;
  color: var(--pp-text-secondary);
}

.estab-schematic-figure {
  margin: 0;
  display: flex;
  flex-direction: column;
}

.estab-schematic-svg {
  width: 100%;
  height: 170px;
  display: block;
  color: var(--pp-text-primary);
}

.estab-schematic-radius-circle {
  fill: rgba(134, 0, 125, 0.14);
  stroke: #86007d;
  stroke-width: 2;
  transition: r 0.18s ease;
}

:global(.painel-page.theme-dark .estab-schematic-radius-circle),
:global([data-theme="dark"] .painel-page .estab-schematic-radius-circle) {
  fill: rgba(246, 135, 212, 0.18);
  stroke: #f687d4;
}

.estab-schematic-pin-ring {
  fill: var(--pp-surface);
  stroke: #86007d;
  stroke-width: 2.5;
}

.estab-schematic-pin-core {
  fill: #86007d;
}

:global(.painel-page.theme-dark .estab-schematic-pin-ring),
:global([data-theme="dark"] .painel-page .estab-schematic-pin-ring) {
  stroke: #f687d4;
}

:global(.painel-page.theme-dark .estab-schematic-pin-core),
:global([data-theme="dark"] .painel-page .estab-schematic-pin-core) {
  fill: #f687d4;
}

.estab-schematic-scale-text {
  font-size: 10px;
  fill: var(--pp-text-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.estab-schematic-caption {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.85rem;
  border-top: 1px solid var(--pp-border);
  font-size: 0.78rem;
  color: var(--pp-text-secondary);
}

.estab-coords-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.76rem;
}

.estab-coords-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.estab-coord-input {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem;
}

.estab-form-actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.25rem;
}

.inline-danger-confirm {
  padding: 0.9rem 1rem;
  border-radius: 12px;
  border: 1px solid var(--pp-red-border);
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.btn-confirm-danger {
  min-height: 44px;
  padding: 0 1.1rem;
  border: 0;
  border-radius: 9999px;
  background: var(--pp-danger-solid);
  color: var(--pp-danger-solid-text);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-confirm-danger:hover:not(:disabled) {
  background: var(--pp-danger-solid-hover);
}

@media (max-width: 960px) {
  .establishments-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .establishments-management-section:not(.is-mobile-detail-open) .detail-column {
    display: none;
  }

  .establishments-management-section.is-mobile-detail-open .establishments-list-column {
    display: none;
  }

  .estab-form-grid,
  .estab-coords-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .estab-address-search-row {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
