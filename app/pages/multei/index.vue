<template>
  <div class="multei-page-root" :class="{ 'is-modal-open': isAnyModalOpen, 'is-standalone': isStandaloneView, 'is-list-mode': viewMode === 'list', 'is-dark': currentTheme === 'dark' }">
    <div
      class="multei-fullscreen-page"
      :style="fullscreenPageStyle"
    >
      <!-- Zona Superior em fluxo normal: Voltar (web) + Logo oficial + GPS + Mapa/Lista + Busca + Linha alinhada de contagem/filtro/legenda -->
      <header
        class="top-header-bar"
        ref="searchContainerRef"
        :inert="isAnyModalOpen || undefined"
        :aria-hidden="isAnyModalOpen ? 'true' : undefined"
      >
        <h1 class="sr-only">Multei — mapa colaborativo de ocorrências de acessibilidade</h1>

        <div class="top-left-controls">
          <NuxtLink
            v-if="!isStandaloneView"
            to="/"
            class="btn-back-home"
            aria-label="Voltar para a página inicial do Vale PcD"
          >
            <MulteiIcon name="arrow-left" :size="18" :stroke-width="2.4" />
            <span class="back-label">Voltar</span>
          </NuxtLink>

          <span class="brand-logo-pill" aria-label="Multei">
            <img
              class="brand-logo-img brand-logo-light"
              src="/images/multei/logo-multei.webp"
              alt="Multei"
              width="704"
              height="266"
              decoding="async"
            />
            <img
              class="brand-logo-img brand-logo-dark"
              src="/images/multei/logo-multei-dark.webp"
              alt="Multei"
              width="704"
              height="266"
              decoding="async"
            />
          </span>

          <div class="top-right-controls">
            <span v-if="locationState === 'granted'" class="gps-chip is-gps">
              <MulteiIcon name="map-pin" :size="14" />
              <span class="gps-chip-label">GPS ativo</span>
            </span>
            <button
              v-else
              type="button"
              class="gps-chip is-gps-off"
              :disabled="locationState === 'requesting'"
              :aria-expanded="gpsPanelMode ? 'true' : 'false'"
              aria-controls="multei-gps-panel"
              @click="handleGpsActivateClick"
            >
              <MulteiIcon name="map-pin" :size="14" />
              <span>{{ locationState === 'requesting' ? 'Localizando...' : 'Ativar GPS' }}</span>
            </button>

            <div class="view-mode-toggle" role="tablist" aria-label="Modo de visualização das ocorrências">
              <button
                type="button"
                role="tab"
                class="view-mode-btn"
                :class="{ 'is-active': viewMode === 'map' }"
                :aria-selected="viewMode === 'map' ? 'true' : 'false'"
                @click="viewMode = 'map'"
              >
                <MulteiIcon name="map" :size="15" />
                <span>Mapa</span>
              </button>
              <button
                type="button"
                role="tab"
                class="view-mode-btn"
                :class="{ 'is-active': viewMode === 'list' }"
                :aria-selected="viewMode === 'list' ? 'true' : 'false'"
                @click="viewMode = 'list'"
              >
                <MulteiIcon name="list" :size="15" />
                <span>Lista ({{ visibleIncidentsCount }})</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Barra de Busca de Endereços -->
        <div class="address-search-wrapper">
          <form class="address-search-box" @submit.prevent="handleSearchSubmit" role="search">
            <MulteiIcon name="search" :size="17" class="search-icon" />

            <input
              ref="searchInputRef"
              v-model="searchQuery"
              type="search"
              class="address-search-input"
              placeholder="Buscar endereço, rua, bairro ou cidade..."
              aria-label="Buscar endereço no mapa"
              autocomplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="multei-address-suggestions"
              :aria-expanded="showSuggestions && (searchResults.length > 0 || searchNoResults || Boolean(searchError)) ? 'true' : 'false'"
              :aria-activedescendant="showSuggestions && highlightedIndex >= 0 ? `multei-address-option-${highlightedIndex}` : undefined"
              @input="handleSearchInput"
              @focus="handleSearchFocus"
              @keydown.down.prevent="moveHighlight(1)"
              @keydown.up.prevent="moveHighlight(-1)"
              @keydown.esc="closeSuggestions"
            />

            <span v-if="isSearchingAddress" class="search-spinner" role="status" aria-label="Buscando endereço"></span>

            <button
              v-if="searchQuery"
              type="button"
              class="btn-clear-search"
              aria-label="Limpar busca"
              @click="clearSearch"
            >
              <MulteiIcon name="x" :size="15" />
            </button>

            <button
              type="submit"
              class="btn-submit-search"
              :disabled="isSearchingAddress || searchQuery.trim().length < 2"
            >
              Buscar
            </button>
          </form>

          <p class="sr-only" role="status" aria-live="polite">{{ searchLiveAnnouncement }}</p>

          <!-- Lista de Sugestões de Endereço -->
          <Transition name="fade-slide">
            <ul
              v-if="showSuggestions && (searchResults.length > 0 || searchNoResults || Boolean(searchError))"
              id="multei-address-suggestions"
              class="address-suggestions-list"
              role="listbox"
              aria-label="Sugestões de endereço"
            >
              <li v-if="searchError" class="suggestion-empty is-error" role="option" aria-disabled="true">
                {{ searchError }}
              </li>
              <li
                v-else-if="searchNoResults && searchResults.length === 0"
                class="suggestion-empty"
                role="option"
                aria-disabled="true"
              >
                Nenhum endereço encontrado para "{{ searchQuery }}"
              </li>
              <li
                v-for="(item, index) in searchResults"
                :id="`multei-address-option-${index}`"
                :key="`${item.latitude}_${item.longitude}_${index}`"
                class="suggestion-item"
                :class="{ 'is-highlighted': index === highlightedIndex }"
                role="option"
                :aria-selected="index === highlightedIndex ? 'true' : 'false'"
                @mousedown.prevent="selectSearchResult(item)"
                @mouseenter="highlightedIndex = index"
              >
                <MulteiIcon name="map-pin" :size="16" class="suggestion-pin" />
                <div class="suggestion-texts">
                  <span class="suggestion-label">{{ item.label }}</span>
                  <span v-if="item.sublabel" class="suggestion-sublabel">{{ item.sublabel }}</span>
                </div>
              </li>
            </ul>
          </Transition>
        </div>

        <!-- Linha alinhada (mesma altura 36px): contagem + seletor Todas/Trânsito/Urbana + Legenda/Status -->
        <div class="map-quick-row">
          <span class="quick-count-pill" role="status" aria-live="polite">
            <span class="count-live-dot" :class="{ 'is-loading': isLoadingSheet }" aria-hidden="true"></span>
            <span v-if="isLoadingSheet">Buscando...</span>
            <span v-else-if="hasLoadedOnce">{{ visibleIncidentsCount }} na região</span>
            <span v-else>Mapa pronto</span>
            <button
              v-if="hasLoadedOnce && !isLoadingSheet && isBoundsZoomedEnough(mapBounds)"
              type="button"
              class="quick-refresh-icon-btn"
              aria-label="Recarregar ocorrências desta região"
              title="Recarregar região"
              @click="handleRegionButtonClick"
            >
              <MulteiIcon name="refresh" :size="13" />
            </button>
          </span>

          <select
            v-model="selectedIncidentType"
            class="quick-type-select"
            :class="{ 'is-filtered': selectedIncidentType !== 'all' }"
            aria-label="Filtrar ocorrências por tipo"
          >
            <option value="all">Todas</option>
            <option value="transito">Trânsito</option>
            <option value="urbana">Urbana</option>
          </select>

          <button
            ref="legendToggleRef"
            type="button"
            class="quick-legend-btn"
            :class="{ 'is-active': isLegendOpen || selectedStatusFilter !== 'all' }"
            :aria-expanded="isLegendOpen ? 'true' : 'false'"
            aria-controls="multei-legend-popover"
            @click="isLegendOpen = !isLegendOpen"
          >
            <span>Legenda{{ selectedStatusFilter !== 'all' ? ` · ${selectedStatusFilter === 'open' ? 'Abertas' : 'Resolvidas'}` : '' }}</span>
          </button>
        </div>

        <Transition name="fade-slide">
          <div
            v-if="isLegendOpen"
            id="multei-legend-popover"
            ref="legendPopoverRef"
            class="legend-popover"
            role="region"
            aria-label="Legenda dos pinos e filtro de status"
          >
            <div class="legend-items-row">
              <span class="legend-item">
                <span class="legend-swatch is-traffic" aria-hidden="true"></span>
                Trânsito
              </span>
              <span class="legend-item">
                <span class="legend-swatch is-urban" aria-hidden="true"></span>
                Mobilidade urbana
              </span>
              <span class="legend-item">
                <span class="legend-swatch is-resolved" aria-hidden="true"></span>
                Resolvida
              </span>
            </div>
            <div class="legend-status-row" role="group" aria-label="Filtrar por situação">
              <button
                type="button"
                class="legend-status-btn"
                :class="{ 'is-active': selectedStatusFilter === 'all' }"
                :aria-pressed="selectedStatusFilter === 'all' ? 'true' : 'false'"
                @click="selectedStatusFilter = 'all'"
              >
                Todas
              </button>
              <button
                type="button"
                class="legend-status-btn"
                :class="{ 'is-active': selectedStatusFilter === 'open' }"
                :aria-pressed="selectedStatusFilter === 'open' ? 'true' : 'false'"
                @click="selectedStatusFilter = 'open'"
              >
                Em aberto
              </button>
              <button
                type="button"
                class="legend-status-btn"
                :class="{ 'is-active': selectedStatusFilter === 'resolved' }"
                :aria-pressed="selectedStatusFilter === 'resolved' ? 'true' : 'false'"
                @click="selectedStatusFilter = 'resolved'"
              >
                Resolvidas
              </button>
            </div>
          </div>
        </Transition>

        <!-- Avisos do mapa (serializados: GPS só aparece depois da escolha de cookies — F15) -->
        <div class="map-status-stack">
          <Transition name="fade-slide">
            <div v-if="loadIncidentsError" class="map-inline-alert is-danger" role="alert">
              <span>{{ loadIncidentsError }}</span>
              <button type="button" class="map-inline-alert-btn" @click="handleRegionButtonClick">
                Tentar novamente
              </button>
            </div>
          </Transition>

          <Transition name="fade-slide">
            <div v-if="shareLinkNotice" class="map-inline-alert" role="status">
              <span>{{ shareLinkNotice }}</span>
              <button
                type="button"
                class="map-inline-alert-close"
                aria-label="Fechar aviso"
                @click="shareLinkNotice = ''"
              >
                <MulteiIcon name="x" :size="16" />
              </button>
            </div>
          </Transition>

          <Transition name="fade-slide">
            <section
              v-if="gpsPanelMode && !isConsentVisible && !isWaitingForInitialAd"
              id="multei-gps-panel"
              class="gps-panel-card"
              :aria-labelledby="gpsPanelMode === 'prompt' ? 'multei-gps-prompt-title' : undefined"
              :aria-label="gpsPanelMode === 'denied' ? 'Localização bloqueada' : undefined"
            >
              <button type="button" class="gps-panel-close" aria-label="Fechar aviso de localização" @click="dismissGpsPanel">
                <MulteiIcon name="x" :size="18" />
              </button>

              <template v-if="gpsPanelMode === 'prompt'">
                <h2 id="multei-gps-prompt-title" class="gps-panel-title">Veja as ocorrências perto de você</h2>
                <p class="gps-panel-desc">
                  Use sua localização para abrir o mapa na sua região. Ela é usada só neste aparelho para validar o local
                  e não é armazenada.
                </p>
                <p v-if="gpsErrorMessage" class="gps-panel-error" role="alert">{{ gpsErrorMessage }}</p>
                <div class="gps-panel-actions">
                  <button
                    type="button"
                    class="gps-panel-btn-primary"
                    :disabled="locationState === 'requesting'"
                    @click="requestLocation"
                  >
                    <MulteiIcon name="map-pin" :size="16" />
                    {{ locationState === 'requesting' ? 'Obtendo localização...' : 'Usar minha localização' }}
                  </button>
                  <button type="button" class="gps-panel-btn-secondary" @click="focusAddressSearch">
                    Buscar um endereço
                  </button>
                </div>
              </template>

              <template v-else>
                <MulteiGpsDeniedHelp
                  :is-retrying="isRetryingGps"
                  dismissible
                  dismiss-label="Buscar um endereço"
                  @retry="retryGpsAfterDenied"
                  @dismiss="focusAddressSearch"
                />
                <p v-if="gpsErrorMessage" class="gps-panel-error" role="alert">{{ gpsErrorMessage }}</p>
              </template>
            </section>
          </Transition>

          <!-- Botão de atualização da região (avisa que também atualiza automaticamente após 3s — F58) -->
          <Transition name="fade-slide">
            <button
              v-if="showRefreshButton && viewMode === 'map'"
              type="button"
              class="btn-floating-refresh"
              @click="handleRegionButtonClick"
            >
              <MulteiIcon name="refresh" :size="16" />
              <span>Atualizar região (auto em 3s)</span>
            </button>
          </Transition>

          <!-- Pill de estado do mapa (região sem ocorrências / zoom muito aberto) -->
          <Transition name="fade-slide">
            <p v-if="mapStatusPillText && viewMode === 'map'" class="map-status-pill" aria-hidden="true">
              {{ mapStatusPillText }}
            </p>
          </Transition>

          <!-- Região viva persistente para anunciar mudanças de estado do mapa a leitores de tela -->
          <p class="sr-only" role="status" aria-live="polite">{{ mapStatusPillText }}</p>
        </div>
      </header>

      <!-- Zona Central em fluxo normal (usada apenas em preview explícito ?adsense_preview=1) -->
      <section
        v-if="isWaitingForInitialAd"
        class="multei-center-loading-zone"
        aria-live="polite"
      >
        <div class="multei-loading-card">
          <MulteiLoadingSpinner />
          <p class="multei-loading-title">Carregando mapa...</p>
          <p class="multei-loading-subtitle">
            Mapeamento colaborativo de acessibilidade e vagas PcD em tempo real
          </p>
        </div>
      </section>
      <div v-else class="multei-center-spacer" aria-hidden="true"></div>

      <!-- Zona Inferior em fluxo normal: Botões Flutuantes (Registrar + Dúvidas?) -->
      <footer
        ref="bottomZoneRef"
        class="bottom-action-zone"
        :class="{ 'has-consent-bar': isConsentVisible && !isWaitingForInitialAd && !isAnyModalOpen }"
        :style="bottomActionContainerStyle"
        :inert="isAnyModalOpen || undefined"
        :aria-hidden="isAnyModalOpen ? 'true' : undefined"
      >
        <MulteiInstallAppBanner
          :suppressed="isWaitingForInitialAd || isAnyModalOpen || isConsentVisible || Boolean(gpsPanelMode) || isHelpMenuOpen"
          :has-created-incident="hasCreatedIncident"
          @standalone-change="handleStandaloneChange"
        />

        <div class="bottom-action-container">
          <div class="report-btn-wrap">
            <Transition name="fade-slide">
              <div
                v-if="!isCurrentLocationInBrazil"
                id="multei-report-outside-br-tip"
                class="report-outside-tooltip"
                role="status"
              >
                <span>Disponível somente no Brasil</span>
                <button
                  v-if="lastKnownUserGps && isUserGpsInBrazil"
                  type="button"
                  class="report-outside-action"
                  @click="centerOnMyGps"
                >
                  Centralizar no meu GPS
                </button>
              </div>
            </Transition>
            <button
              type="button"
              class="btn btn-primary btn-floating-report"
              :class="{ 'is-unavailable': !isCurrentLocationInBrazil }"
              :aria-disabled="!isCurrentLocationInBrazil ? 'true' : undefined"
              :aria-describedby="!isCurrentLocationInBrazil ? 'multei-report-outside-br-tip' : undefined"
              aria-label="Registrar nova ocorrência"
              @click="handleOpenCreateModal"
            >
              <MulteiIcon name="camera" :size="18" />
              <span>Registrar</span>
            </button>
          </div>

          <div class="help-menu-wrapper" ref="helpMenuRef" @keydown.esc="closeHelpMenu(true)">
            <Transition name="help-menu-pop">
              <nav
                v-if="isHelpMenuOpen"
                id="multei-help-menu"
                ref="helpMenuNavRef"
                class="help-upward-menu"
                aria-label="Ajuda e opções do Multei"
              >
                <p class="help-group-label">Ajuda rápida</p>
                <ul class="help-menu-list">
                  <li>
                    <button type="button" class="help-menu-item" @click="openWhatToReportModal">
                      <MulteiIcon name="info" :size="17" />
                      <span>O que posso registrar?</span>
                    </button>
                  </li>
                  <li>
                    <button type="button" class="help-menu-item" @click="openTermsModal">
                      <MulteiIcon name="shield" :size="17" />
                      <span>Termos e Privacidade</span>
                    </button>
                  </li>
                  <li>
                    <button type="button" class="help-menu-item" @click="openConsentPreferences">
                      <MulteiIcon name="sliders" :size="17" />
                      <span>Preferências de cookies</span>
                    </button>
                  </li>
                </ul>

                <div class="help-menu-divider" role="separator"></div>
                <p class="help-group-label">Aparência</p>
                <div class="help-appearance-row">
                  <button
                    type="button"
                    class="help-appearance-btn"
                    :aria-pressed="currentTheme === 'dark' ? 'true' : 'false'"
                    @click="toggleTheme"
                  >
                    <MulteiIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="16" />
                    <span>{{ currentTheme === 'dark' ? 'Tema claro' : 'Tema escuro' }}</span>
                  </button>
                  <div class="help-font-group" role="group" aria-label="Tamanho da fonte">
                    <button
                      type="button"
                      class="help-font-btn"
                      :disabled="fontSizeLevel <= -3"
                      aria-label="Diminuir fonte"
                      @click="changeFontSize(-1)"
                    >
                      A-
                    </button>
                    <button
                      type="button"
                      class="help-font-btn"
                      :disabled="fontSizeLevel >= 3"
                      aria-label="Aumentar fonte"
                      @click="changeFontSize(1)"
                    >
                      A+
                    </button>
                  </div>
                </div>

                <div class="help-menu-divider" role="separator"></div>
                <p class="help-group-label">Saiba mais</p>
                <ul class="help-menu-list">
                  <li>
                    <NuxtLink
                      v-if="isStandaloneView"
                      :to="multeiRoute('/multei/sobre')"
                      class="help-menu-item"
                      @click="handleStandaloneHelpLinkClick"
                    >
                      <MulteiIcon name="book" :size="17" />
                      <span>Sobre o Multei</span>
                    </NuxtLink>
                    <a
                      v-else
                      href="/multei/sobre"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="help-menu-item"
                      @click="isHelpMenuOpen = false"
                    >
                      <MulteiIcon name="book" :size="17" />
                      <span>Sobre o Multei<span class="sr-only"> (abre em nova aba)</span></span>
                      <MulteiIcon name="arrow-up-right" :size="14" class="help-menu-ext" />
                    </a>
                  </li>
                  <li>
                    <NuxtLink
                      v-if="isStandaloneView"
                      :to="multeiRoute('/multei/orientacoes')"
                      class="help-menu-item"
                      @click="handleStandaloneHelpLinkClick"
                    >
                      <MulteiIcon name="file-text" :size="17" />
                      <span>Orientações de uso</span>
                    </NuxtLink>
                    <a
                      v-else
                      href="/multei/orientacoes"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="help-menu-item"
                      @click="isHelpMenuOpen = false"
                    >
                      <MulteiIcon name="file-text" :size="17" />
                      <span>Orientações de uso<span class="sr-only"> (abre em nova aba)</span></span>
                      <MulteiIcon name="arrow-up-right" :size="14" class="help-menu-ext" />
                    </a>
                  </li>
                  <li>
                    <NuxtLink
                      v-if="isStandaloneView"
                      :to="multeiRoute('/multei/credencial')"
                      class="help-menu-item"
                      @click="handleStandaloneHelpLinkClick"
                    >
                      <MulteiIcon name="card" :size="17" />
                      <span>Credencial de estacionamento</span>
                    </NuxtLink>
                    <a
                      v-else
                      href="/multei/credencial"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="help-menu-item"
                      @click="isHelpMenuOpen = false"
                    >
                      <MulteiIcon name="card" :size="17" />
                      <span>Credencial de estacionamento<span class="sr-only"> (abre em nova aba)</span></span>
                      <MulteiIcon name="arrow-up-right" :size="14" class="help-menu-ext" />
                    </a>
                  </li>
                </ul>
              </nav>
            </Transition>

            <button
              ref="helpToggleRef"
              type="button"
              class="btn-floating-help"
              :class="{ 'is-open': isHelpMenuOpen }"
              :aria-expanded="isHelpMenuOpen ? 'true' : 'false'"
              aria-controls="multei-help-menu"
              @click="toggleHelpMenu"
            >
              <MulteiIcon name="help" :size="18" />
              <span>Dúvidas?</span>
            </button>
          </div>
        </div>
      </footer>

      <!-- Barra de Consentimento de Cookies do Multei (pesos equivalentes na paleta Vale PcD — F39) -->
      <Transition name="multei-consent-slide">
        <div
          v-if="isConsentVisible && !isWaitingForInitialAd && !isAnyModalOpen"
          id="multei-cookie-consent-bar"
          ref="consentBarRef"
          class="multei-consent-bar"
          role="region"
          aria-label="Preferências de cookies e privacidade"
          @keydown.esc="closeConsentIfSaved"
        >
          <button
            v-if="currentConsentChoice"
            type="button"
            class="multei-consent-close"
            aria-label="Fechar preferências de cookies"
            @click="closeConsentIfSaved"
          >
            <MulteiIcon name="x" :size="18" />
          </button>

          <p class="multei-consent-text">
            <span v-if="currentConsentChoice" class="multei-consent-current">
              Sua escolha atual: <strong>{{ currentConsentChoice === 'all' ? 'Aceitar todos' : 'Apenas essenciais' }}</strong>.
              <template v-if="currentConsentChoice === 'all'">
                Trocar para apenas essenciais recarregará esta página preservando sua posição no mapa.
              </template>
            </span>
            Utilizamos cookies essenciais para o mapa funcionar e, com sua permissão, anúncios e métricas do Google que mantêm o Multei gratuito.
            Leia os <button type="button" class="multei-consent-link" @click="openTermsModal">Termos de Uso e Privacidade</button>.
          </p>
          <div class="multei-consent-actions">
            <button
              ref="consentFirstButtonRef"
              type="button"
              class="btn-multei-consent-essential"
              :aria-pressed="currentConsentChoice ? (currentConsentChoice === 'essentials' ? 'true' : 'false') : undefined"
              @click="acceptOnlyEssentials"
            >
              Apenas essenciais
            </button>
            <button
              type="button"
              class="btn-multei-consent-all"
              :aria-pressed="currentConsentChoice ? (currentConsentChoice === 'all' ? 'true' : 'false') : undefined"
              @click="acceptAll"
            >
              Aceitar todos
            </button>
          </div>
        </div>
      </Transition>

      <!-- Conteúdo principal acessível (id="main-content" no <main> ativo — F65) -->
      <main
        v-if="!isWaitingForInitialAd"
        id="main-content"
        class="fullscreen-map-container"
        :aria-label="viewMode === 'list' ? 'Lista de ocorrências na região' : 'Mapa de ocorrências'"
        :inert="isAnyModalOpen || undefined"
        :aria-hidden="isAnyModalOpen ? 'true' : undefined"
      >
        <MulteiMapDisplay
          v-show="viewMode === 'map'"
          ref="mapDisplayRef"
          :incidents="filteredIncidents"
          :initial-center="initialCenter"
          :initial-zoom="initialCenter.zoom || 15"
          :show-user-location-dot="locationState === 'granted'"
          :bottom-padding="mapBottomPaddingPx"
          height="100%"
          @marker-click="handleMarkerClick"
          @bounds-change="handleBoundsChange"
          @user-location-found="handleUserLocationFound"
          @user-location-error="handleMapLocationError"
        />

        <!-- Visão alternativa em lista acessível (F10) -->
        <section
          v-if="viewMode === 'list'"
          class="incidents-list-view"
          aria-label="Ocorrências visíveis na área atual"
          :style="listViewPaddingStyle"
        >
          <div class="incidents-list-inner">
            <div v-if="isLoadingSheet" class="incidents-list-empty" role="status">
              <MulteiLoadingSpinner />
              <p>Buscando ocorrências na região...</p>
            </div>
            <div v-else-if="visiblePins.length === 0" class="incidents-list-empty">
              <p class="incidents-list-empty-title">
                {{ !hasLoadedOnce ? 'Busque um endereço ou ative o GPS' : 'Nenhuma ocorrência visível nesta área' }}
              </p>
              <p class="incidents-list-empty-sub">
                {{ !hasLoadedOnce ? 'As ocorrências aparecerão aqui assim que você selecionar uma região.' : 'Ajuste os filtros ou volte ao mapa para explorar ruas próximas.' }}
              </p>
              <button type="button" class="incidents-list-back-btn" @click="viewMode = 'map'">
                Voltar para o mapa
              </button>
            </div>
            <ul v-else class="incidents-list-grid">
              <li v-for="pin in visiblePins" :key="pin.id || `${pin.latitude}_${pin.longitude}`" class="incident-list-card">
                <div class="incident-list-badges">
                  <span class="incident-list-badge" :class="getPinListBadgeClass(pin)">
                    {{ getPinListBadgeLabel(pin) }}
                  </span>
                  <span
                    v-if="getPinEstablishmentBadge(pin)"
                    class="incident-list-estab-badge"
                    :class="`is-${getPinEstablishmentBadge(pin).tone}`"
                  >
                    <MulteiIcon :name="getPinEstablishmentBadge(pin).icon" :size="12" />
                    <span>{{ getPinEstablishmentBadge(pin).label }}</span>
                  </span>
                  <span v-if="(pin.displayGroupCount || pin.groupCount || 1) > 1" class="incident-list-count">
                    {{ pin.displayGroupCount || pin.groupCount }} registros
                  </span>
                </div>
                <h2 class="incident-list-address">{{ formatPinListAddress(pin) }}</h2>
                <p class="incident-list-meta">
                  <span>{{ formatPinListCity(pin) }}</span>
                  <span>{{ formatPinListDate(pin.timestamp) }}</span>
                </p>
                <div class="incident-list-actions">
                  <button type="button" class="incident-list-btn-primary" @click="handleMarkerClick(pin)">
                    Ver detalhes
                  </button>
                  <button type="button" class="incident-list-btn-secondary" @click="focusPinOnMap(pin)">
                    <MulteiIcon name="map-pin" :size="15" />
                    <span>Ver no mapa</span>
                  </button>
                </div>
              </li>
            </ul>
          </div>
        </section>
      </main>
    </div>

    <!-- Modais teleportados para <body> para escapar do stacking context z-index: 10 (F67) -->
    <ClientOnly>
      <Teleport to="body">
        <div class="multei-teleport-root">
          <!-- Modal Tela Cheia: O que posso registrar? -->
          <Transition name="fade-modal">
            <div
              v-if="isWhatToReportModalOpen"
              ref="whatToReportModalRef"
              class="what-to-report-fullscreen-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="what-to-report-title"
            >
              <div class="what-to-report-content">
                <div class="what-to-report-topbar">
                  <span class="what-to-report-badge">Guia de ocorrências</span>
                  <button
                    type="button"
                    class="what-to-report-close-btn"
                    aria-label="Fechar guia de ocorrências"
                    @click="isWhatToReportModalOpen = false"
                  >
                    <MulteiIcon name="x" :size="16" />
                    <span>Fechar</span>
                  </button>
                </div>

                <MulteiWhatToReportContent :heading-level="2" title-id="what-to-report-title" />

                <div class="what-to-report-footer">
                  <button type="button" class="btn btn-primary what-to-report-cta" @click="isWhatToReportModalOpen = false">
                    Entendi, voltar ao mapa
                  </button>
                </div>
              </div>
            </div>
          </Transition>

          <!-- Pop-up no Mapa: Termos de Uso e Política de Privacidade Completos -->
          <Transition name="fade-modal">
            <div
              v-if="isTermsModalOpen"
              class="terms-popup-backdrop"
              @click.self="closeTermsModal"
            >
              <div
                ref="termsModalRef"
                class="terms-popup-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="multei-terms-popup-title"
              >
                <div class="terms-popup-topbar">
                  <span class="what-to-report-badge">Termos e Privacidade</span>
                  <div class="terms-popup-topbar-actions">
                    <button
                      type="button"
                      class="what-to-report-close-btn"
                      aria-label="Fechar janela de termos e privacidade"
                      @click="closeTermsModal"
                    >
                      <MulteiIcon name="x" :size="16" />
                      <span>Fechar</span>
                    </button>
                  </div>
                </div>

                <div class="terms-popup-scroll-body">
                  <MulteiTermsContent
                    heading-tag="h2"
                    title-id="multei-terms-popup-title"
                    @navigate-map="closeTermsModal"
                  />
                </div>

                <div class="terms-popup-footer">
                  <button type="button" class="btn btn-primary what-to-report-cta" @click="closeTermsModal">
                    Fechar e voltar ao mapa
                  </button>
                </div>
              </div>
            </div>
          </Transition>

          <!-- Modal para Inclusão de Nova Ocorrência (camera-first vertical 9:16 em 2 toques) -->
          <MulteiCreateIncidentModal
            v-if="isCreateModalOpen"
            :current-location="lastKnownUserGps"
            :fallback-location="currentMapCenter || initialCenter"
            :apps-script-url="appsScriptUrl"
            :is-gps-enabled="locationState === 'granted'"
            @close="isCreateModalOpen = false"
            @incident-created="handleIncidentCreated"
            @gps-enabled="handleUserLocationFound"
          />

          <!-- Modal de Detalhes da Ocorrência Clicada -->
          <MulteiIncidentModal
            v-if="selectedIncident"
            :incident="selectedIncident"
            :apps-script-url="appsScriptUrl"
            @close="selectedIncident = null"
            @incident-reported="handleIncidentReported"
            @incident-updated="handleIncidentUpdated"
          />
        </div>
      </Teleport>
    </ClientOnly>

    <!-- Conteúdo semântico oculto (<h2> em vez de segundo <h1>, sem id="main-content" nem 180vh — F54, F65) -->
    <div class="multei-seo-backdrop" aria-hidden="true" inert>
      <article class="multei-seo-article">
        <header>
          <h2 class="seo-main-heading">Multei - Registro anônimo de uso irregular de vagas para PcD e Mobilidade Urbana</h2>
          <p>
            Plataforma pública e colaborativa do projeto Vale PcD para mapeamento de infrações em vagas exclusivas para
            pessoas com deficiência e barreiras de acessibilidade nas cidades brasileiras.
          </p>
        </header>

        <section>
          <h2>Mapeamento colaborativo de acessibilidade e fiscalização cidadã</h2>
          <p>
            O Multei é uma iniciativa da ONG Vale PcD dedicada ao mapeamento colaborativo de infrações de trânsito e
            barreiras de mobilidade urbana que prejudicam a autonomia e a segurança de pessoas com deficiência (PcD) e
            pessoas com mobilidade reduzida em todo o Brasil. Utilizando recursos de geolocalização e inteligência
            artificial para proteção automática de privacidade (anonimização de placas veiculares e rostos), a plataforma
            permite registrar ocorrências em tempo real.
          </p>
          <p>
            Entre as principais ocorrências mapeadas estão o estacionamento irregular em vagas reservadas para pessoas com
            deficiência sem credencial oficial (Art. 181, inciso XX do Código de Trânsito Brasileiro - CTB), o bloqueio de
            calçadas, passeios públicos e faixas de travessia de pedestres (Art. 181, inciso VIII do CTB), a obstrução de
            rampas de acessibilidade e esquinas (Art. 181, inciso I do CTB), além de calçadas quebradas, buracos, ausência de
            piso tátil e obstáculos que interrompem rotas acessíveis.
          </p>
          <p>
            Os dados consolidados pelo Multei formam um painel de inteligência urbana para apoiar órgãos de trânsito,
            prefeituras e políticas públicas de inclusão e desenho universal nas cidades brasileiras.
          </p>
        </section>

        <section>
          <h2>Direitos de mobilidade urbana, Lei Brasileira de Inclusão e Código de Trânsito</h2>
          <p>
            A Lei Brasileira de Inclusão da Pessoa com Deficiência (Lei nº 13.146/2015) assegura o direito ao transporte e à
            mobilidade da pessoa com deficiência ou com mobilidade reduzida, em igualdade de oportunidades com as demais
            pessoas, por meio da identificação e da eliminação de todos os obstáculos e barreiras ao seu acesso.
          </p>
          <p>
            Desde a vigência da Lei Brasileira de Inclusão, estacionamentos privados de uso coletivo — como supermercados,
            shopping centers, centros comerciais, hospitais e instituições de ensino — passaram a ser equiparados às vias
            públicas para fins de fiscalização de trânsito. O uso indevido das vagas reservadas sem a credencial oficial
            configura infração gravíssima sujeita a multa e remoção do veículo.
          </p>
          <p>
            A participação cidadã no registro de barreiras arquitetônicas, urbanísticas e de trânsito contribui diretamente
            para cidades mais seguras, calçadas caminháveis, travessias sinalizadas e respeito contínuo aos direitos humanos
            e à acessibilidade universal.
          </p>
        </section>
      </article>
    </div>
  </div>
</template>

<script setup>
  import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount, resolveComponent } from 'vue';
  import { useRoute } from 'vue-router';
  import '~/assets/css/multei-public.css';
  import {
    fetchIncidentsByVisibleArea,
    subscribeToMulteiLiveEvents,
    applyLocalIncidentCachePatches,
    isFirebaseMockEnabled,
    MOCK_BH_DEFAULT_CENTER
  } from '~/services/firebaseService';
  import {
    requestUserLocation,
    searchAddresses,
    isCoordinateInBrazilBounds,
    checkIfCoordsInBrazil
  } from '~/services/geoService';
  import { decodeIncidentShareToken } from '~/services/imageProcessor';
  import { disposeRewardedAdSession } from '~/services/rewardedAdService';
  import { maybePreloadRewardedAd, resolveValidationAdUnit } from '~/utils/multeiRewardedGate';
  import {
    isMulteiAppRoute,
    isMulteiStandaloneMode,
    resolveMulteiRoutePath
  } from '~/utils/multeiStandalone';
  import {
    resolveEstablishmentPublicState,
    getEstablishmentBadgeMeta
  } from '~/utils/multeiEstablishments';
  import { useModalAccessibility } from '~/composables/useModalAccessibility';
  import { useSitePreferences } from '~/composables/useSitePreferences';
  import {
    syncAdSenseSuppressionForPath,
    ensureAdSenseScriptLoaded,
    getMulteiConsent,
    setMulteiConsent
  } from '~/plugins/analytics.client';

const { currentTheme, fontSizeLevel, toggleTheme, changeFontSize } = useSitePreferences();

definePageMeta({
  layout: false
});

useHead({
  title: 'Multei: denuncie vagas PcD e calçadas sem acessibilidade | Vale PcD',
  htmlAttrs: {
    class: 'multei-map-lock-scroll'
  },
  bodyAttrs: {
    class: 'multei-map-lock-scroll'
  },
  meta: [
    {
      name: 'description',
      content: 'Mapa colaborativo, gratuito e anônimo para denunciar carros sem credencial em vagas PcD e calçadas esburacadas ou sem rampa. A IA desfoca rostos e placas.'
    }
  ],
  // Dados estruturados (schema.org) para o Google entender o que é a ferramenta
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Multei',
        alternateName: 'Multei · Vale PcD',
        url: 'https://www.valepcd.com.br/multei',
        description:
          'Mapa colaborativo, gratuito e anônimo para registrar o uso irregular de vagas reservadas para pessoas com deficiência e problemas de mobilidade urbana, como calçadas esburacadas e falta de rampas. A inteligência artificial desfoca rostos e placas antes de qualquer publicação.',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web',
        inLanguage: 'pt-BR',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
        areaServed: { '@type': 'Country', name: 'Brasil' },
        image: 'https://www.valepcd.com.br/images/multei/og-multei.webp',
        publisher: {
          '@type': 'NGO',
          name: 'Vale PcD',
          url: 'https://www.valepcd.com.br',
          logo: 'https://www.valepcd.com.br/images/multei/logo-multei-512.webp'
        }
      })
    }
  ],
  // Preconnect apenas nesta página (é a única com mapa). Abre a conexão TLS
  // enquanto o bundle ainda está sendo avaliado, reduzindo o atraso até o
  // primeiro tile do mapa — que é justamente o elemento de LCP aqui.
  link: [
    { rel: 'canonical', href: 'https://www.valepcd.com.br/multei' },
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' },
    { rel: 'preconnect', href: 'https://maps.googleapis.com', crossorigin: '' },
    { rel: 'preconnect', href: 'https://maps.gstatic.com', crossorigin: '' }
  ]
});

useMulteiSeo({
  shareTitle: 'Multei: denuncie vagas PcD desrespeitadas e calçadas inacessíveis',
  shareDescription: 'Gratuito, sem cadastro e 100% anônimo. Tire a foto, a IA desfoca rostos e placas, e acompanhe no mapa o que já foi resolvido na sua cidade. Por cidades mais acessíveis.'
});

const config = useRuntimeConfig();
const route = useRoute();
const appsScriptUrl = ref(config.public.appsScriptUrl || '');

const detectStandaloneMode = isMulteiStandaloneMode;

const isStandaloneApp = ref(false);
const isStandaloneView = computed(() => isStandaloneApp.value || isMulteiAppRoute(route.path));
const multeiRoute = (target) => resolveMulteiRoutePath(target, route.path);
const handleStandaloneChange = (val) => {
  isStandaloneApp.value = Boolean(val || detectStandaloneMode());
};

const mapDisplayRef = ref(null);
const bottomZoneRef = ref(null);
const consentBarRef = ref(null);
const bottomZoneHeightPx = ref(0);
const consentBarHeightPx = ref(0);
let bottomResizeObserver = null;
const viewMode = ref('map'); // 'map' | 'list'
const isLegendOpen = ref(false);
const legendToggleRef = ref(null);
const legendPopoverRef = ref(null);
const selectedStatusFilter = ref('all'); // 'all' | 'open' | 'resolved'
const hasCreatedIncident = ref(false);
const loadIncidentsError = ref('');
const shareLinkNotice = ref('');
const lastKnownUserGps = ref(null);

const isCreateModalOpen = ref(false);
const selectedIncident = ref(null);
const isLoadingSheet = ref(false);
const locationState = ref('idle'); // 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable'
const filterScope = ref('nearby'); // 'nearby' ou 'all'

// Painel de localização: 'prompt' (pré-permissão com contexto) | 'denied' (instruções para liberar) | null
const gpsPanelMode = ref(null);
const gpsErrorMessage = ref('');
const isRetryingGps = ref(false);
const searchInputRef = ref(null);
const hasLoadedOnce = ref(false);

// Trava geográfica: com GPS concedido, valida pela posição real do usuário (F41)
const isUserGpsInBrazil = ref(true);
const isMapCenterInBrazil = ref(true);
let mapCenterCountryTimer = null;
let latestCenterCheckId = 0;

const isCurrentLocationInBrazil = computed(() =>
  locationState.value === 'granted' ? isUserGpsInBrazil.value : isMapCenterInBrazil.value
);

const centerOnMyGps = () => {
  if (!lastKnownUserGps.value) return;
  const coords = { ...lastKnownUserGps.value };
  viewMode.value = 'map';
  initialCenter.value = { ...coords, zoom: 16 };
  currentMapCenter.value = coords;
  mapDisplayRef.value?.centerOnCoords?.(coords.latitude, coords.longitude, 16);
  verifyMapCenterInBrazil(coords, true);
};

const verifyMapCenterInBrazil = (coords, immediate = false) => {
  if (!coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
    return;
  }
  if (!isCoordinateInBrazilBounds(coords.latitude, coords.longitude)) {
    if (mapCenterCountryTimer) {
      clearTimeout(mapCenterCountryTimer);
      mapCenterCountryTimer = null;
    }
    isMapCenterInBrazil.value = false;
    return;
  }

  const runCheck = async () => {
    const checkId = ++latestCenterCheckId;
    const inBr = await checkIfCoordsInBrazil(coords.latitude, coords.longitude);
    if (checkId === latestCenterCheckId) {
      isMapCenterInBrazil.value = inBr;
    }
  };

  if (immediate) {
    if (mapCenterCountryTimer) {
      clearTimeout(mapCenterCountryTimer);
      mapCenterCountryTimer = null;
    }
    runCheck();
  } else {
    if (mapCenterCountryTimer) clearTimeout(mapCenterCountryTimer);
    mapCenterCountryTimer = setTimeout(runCheck, 350);
  }
};

const verifyUserGpsInBrazil = async (coords) => {
  if (!coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
    return false;
  }
  if (!isCoordinateInBrazilBounds(coords.latitude, coords.longitude)) {
    isUserGpsInBrazil.value = false;
    isMapCenterInBrazil.value = false;
    return false;
  }
  const inBr = await checkIfCoordsInBrazil(coords.latitude, coords.longitude);
  isUserGpsInBrazil.value = inBr;
  return inBr;
};

const handleOpenCreateModal = async () => {
  // Fora do Brasil o botão fica visível (aria-disabled) com o aviso "Disponível somente no Brasil"
  if (!isCurrentLocationInBrazil.value) return;
  const checkCoords = locationState.value === 'granted' && lastKnownUserGps.value
    ? lastKnownUserGps.value
    : (currentMapCenter.value || initialCenter.value);
  if (checkCoords && !isCoordinateInBrazilBounds(checkCoords.latitude, checkCoords.longitude)) {
    if (locationState.value === 'granted') {
      isUserGpsInBrazil.value = false;
    } else {
      isMapCenterInBrazil.value = false;
    }
    return;
  }
  isCreateModalOpen.value = true;
};

  // Menu flutuante "Dúvidas?" e modais "O que denunciar?" / "Termos e Privacidade"
  const helpMenuRef = ref(null);
  const isHelpMenuOpen = ref(false);
  const isWhatToReportModalOpen = ref(false);
  const whatToReportModalRef = ref(null);
  const isTermsModalOpen = ref(false);
  const termsModalRef = ref(null);

  const isAnyModalOpen = computed(() =>
    Boolean(
      isCreateModalOpen.value ||
      selectedIncident.value ||
      isWhatToReportModalOpen.value ||
      isTermsModalOpen.value
    )
  );

  watch(
    isAnyModalOpen,
    (open) => {
      if (typeof document === 'undefined' || typeof window === 'undefined') return;
      document.documentElement.classList.toggle('multei-modal-scroll-locked', open);
      document.body?.classList.toggle('multei-modal-scroll-locked', open);
      if (open && window.scrollY > 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }
    },
    { immediate: true }
  );

  useModalAccessibility({
    modalRef: whatToReportModalRef,
    isOpen: isWhatToReportModalOpen,
    onRequestClose: () => {
      isWhatToReportModalOpen.value = false;
      return 'closed';
    }
  });

  useModalAccessibility({
    modalRef: termsModalRef,
    isOpen: isTermsModalOpen,
    onRequestClose: () => {
      isTermsModalOpen.value = false;
      return 'closed';
    }
  });

  const helpToggleRef = ref(null);
  const helpMenuNavRef = ref(null);

  const toggleHelpMenu = () => {
    const opening = !isHelpMenuOpen.value;
    isHelpMenuOpen.value = opening;
    if (opening) {
      isLegendOpen.value = false;
      nextTick(() => {
        const first = helpMenuNavRef.value?.querySelector?.('button, a[href]');
        first?.focus?.();
      });
    }
  };

  const closeHelpMenu = (returnFocus = false) => {
    if (!isHelpMenuOpen.value) return;
    isHelpMenuOpen.value = false;
    if (returnFocus) {
      helpToggleRef.value?.focus?.();
    }
  };

  const openWhatToReportModal = () => {
    isHelpMenuOpen.value = false;
    isWhatToReportModalOpen.value = true;
  };

  const openTermsModal = () => {
    isHelpMenuOpen.value = false;
    isTermsModalOpen.value = true;
  };

  const closeTermsModal = () => {
    isTermsModalOpen.value = false;
  };

  // Consentimento de Cookies do Multei (Apenas Essenciais vs Aceitar Todos — validade de 1 mês)
  const isConsentVisible = ref(false);
  // Escolha já salva (null na primeira visita). Usada ao reabrir a barra pelo menu "Dúvidas?"
  const currentConsentChoice = ref(null);
  const consentFirstButtonRef = ref(null);

  // Revogação tão fácil quanto o consentimento (LGPD): reabre a barra a partir do menu de ajuda
  const openConsentPreferences = () => {
    isHelpMenuOpen.value = false;
    currentConsentChoice.value = getMulteiConsent();
    isConsentVisible.value = true;
    nextTick(() => {
      consentFirstButtonRef.value?.focus?.();
    });
  };

  const closeConsentIfSaved = () => {
    if (!currentConsentChoice.value) return;
    isConsentVisible.value = false;
    helpToggleRef.value?.focus?.();
  };

  const disableNonEssentialCookies = () => {
    if (typeof window === 'undefined') return;
    disposeRewardedAdSession();
    stopAdMutationObservers();
    if (window.gtag) {
      window.gtag('consent', 'update', {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied'
      });
    }
    syncAdSenseSuppressionForPath(window.location.pathname, config.public.adsenseClient);
  };

  const enableNonEssentialCookies = (triggerPageView = false) => {
    if (typeof window === 'undefined') return;

    if (window.gtag) {
      window.gtag('consent', 'update', {
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
        analytics_storage: 'granted'
      });

      if (triggerPageView && typeof document !== 'undefined') {
        window.gtag('event', 'page_view', {
          page_title: document.title,
          page_path: route.fullPath,
          page_location: window.location.href
        });
      }
    }

    syncAdSenseSuppressionForPath(window.location.pathname, config.public.adsenseClient);
    ensureAdSenseScriptLoaded(config.public.adsenseClient);
    startAdMutationObservers();
    scheduleAdOffsetChecks();
    maybePreloadRewardedAd(resolveValidationAdUnit(config.public));
  };

  const acceptOnlyEssentials = () => {
    const previousChoice = currentConsentChoice.value;
    setMulteiConsent('essentials');
    currentConsentChoice.value = 'essentials';
    isConsentVisible.value = false;
    disableNonEssentialCookies();
    // Scripts de anúncio já carregados só deixam de rodar após recarregar a página; preserva lat/lng na URL
    if (previousChoice === 'all' && typeof window !== 'undefined') {
      try {
        const c = currentMapCenter.value;
        if (c && Number.isFinite(c.latitude) && Number.isFinite(c.longitude)) {
          const url = new URL(window.location.href);
          url.searchParams.set('lat', String(Number(c.latitude).toFixed(6)));
          url.searchParams.set('lng', String(Number(c.longitude).toFixed(6)));
          window.history.replaceState({}, '', url.toString());
        }
      } catch {}
      window.location.reload();
    }
  };

  const acceptAll = () => {
    setMulteiConsent('all');
    currentConsentChoice.value = 'all';
    isConsentVisible.value = false;
    // Reserva o espaço do anúncio âncora ANTES de ele carregar, para os botões não "pularem" sob o dedo
    startAdSpaceReservation();
    enableNonEssentialCookies(true);
  };

  // Estado da Barra de Busca de Endereços
  const searchContainerRef = ref(null);
  const searchQuery = ref('');
  const searchResults = ref([]);
  const isSearchingAddress = ref(false);
  const showSuggestions = ref(false);
  const searchNoResults = ref(false);
  const searchError = ref('');
  const searchLiveAnnouncement = computed(() => {
    if (isSearchingAddress.value) return 'Buscando endereço...';
    if (searchError.value) return searchError.value;
    if (searchNoResults.value) return `Nenhum endereço encontrado para ${searchQuery.value}.`;
    if (showSuggestions.value && searchResults.value.length > 0) {
      return `${searchResults.value.length} sugestão${searchResults.value.length > 1 ? 'ões' : ''} encontrada${searchResults.value.length > 1 ? 's' : ''}.`;
    }
    return '';
  });
  const highlightedIndex = ref(-1);
  let searchDebounceTimer = null;
  let boundsFetchDebounceTimer = null;

// Sem localização definida o mapa abre na visão geral do Brasil (sem consultar o Firestore).
// A busca de ocorrências só acontece quando há uma região concreta (GPS, endereço, link ou zoom manual).
const BRAZIL_OVERVIEW_CENTER = { latitude: -14.235, longitude: -51.9253, zoom: 4, isSearchResult: true };

const defaultMapCenter = isFirebaseMockEnabled()
  ? { latitude: MOCK_BH_DEFAULT_CENTER.latitude, longitude: MOCK_BH_DEFAULT_CENTER.longitude }
  : { ...BRAZIL_OVERVIEW_CENTER };

const initialCenter = ref({ ...defaultMapCenter });

const currentMapCenter = ref({ latitude: defaultMapCenter.latitude, longitude: defaultMapCenter.longitude });

// Áreas já consultadas nesta sessão (círculos equivalentes ao raio usado em fetchIncidentsByVisibleArea).
// Evita novas leituras quando o mapa é movido só um pouco para os lados.
const LOADED_AREA_TTL_MS = 15 * 60 * 1000; // mesmo TTL do cache regional do firebaseService
const MAX_LOADED_AREAS = 12;
const MAX_FETCH_CORNER_KM = 60; // acima disso o zoom está aberto demais para buscar (raio máx. do serviço = 80 km)
const AUTO_REFRESH_IDLE_MS = 3000;
const loadedAreas = ref([]);
const locallyAddedIncidentIds = new Set();
let autoRefreshTimer = null;

const incidents = ref([]);
const mapBounds = ref(null);
const lastQueriedBounds = ref(null);

  const runAddressSearch = async (queryText) => {
    const clean = (queryText || '').trim();
    if (clean.length < 2) {
      searchResults.value = [];
      searchNoResults.value = false;
      searchError.value = '';
      isSearchingAddress.value = false;
      return [];
    }

    isSearchingAddress.value = true;
    searchNoResults.value = false;
    searchError.value = '';
    try {
      const results = await searchAddresses(clean);
      searchResults.value = results;
      searchNoResults.value = results.length === 0;
      highlightedIndex.value = results.length > 0 ? 0 : -1;
      showSuggestions.value = true;
      return results;
    } catch (err) {
      console.warn('[multei] Erro ao buscar endereço:', err);
      searchResults.value = [];
      searchNoResults.value = false;
      searchError.value = 'Não foi possível buscar o endereço agora. Verifique sua conexão e tente novamente.';
      showSuggestions.value = true;
      return [];
    } finally {
      isSearchingAddress.value = false;
    }
  };

  const handleSearchInput = () => {
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    const clean = searchQuery.value.trim();
    if (clean.length < 2) {
      searchResults.value = [];
      searchNoResults.value = false;
      searchError.value = '';
      showSuggestions.value = false;
      isSearchingAddress.value = false;
      return;
    }
    searchDebounceTimer = setTimeout(() => {
      runAddressSearch(clean);
    }, 320);
  };

  const handleSearchFocus = () => {
    if (searchResults.value.length > 0 || searchNoResults.value || searchError.value) {
      showSuggestions.value = true;
    }
  };

  const closeSuggestions = () => {
    showSuggestions.value = false;
    highlightedIndex.value = -1;
  };

  const clearSearch = () => {
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchQuery.value = '';
    searchResults.value = [];
    searchNoResults.value = false;
    searchError.value = '';
    showSuggestions.value = false;
    highlightedIndex.value = -1;
    nextTick(() => {
      searchInputRef.value?.focus?.();
    });
  };

  const moveHighlight = (delta) => {
    if (!showSuggestions.value || searchResults.value.length === 0) return;
    const total = searchResults.value.length;
    highlightedIndex.value = (highlightedIndex.value + delta + total) % total;
  };

  const selectSearchResult = (item) => {
    if (!item) return;
    searchQuery.value = item.formattedAddress || item.label;
    showSuggestions.value = false;
    searchNoResults.value = false;

    const targetCoords = {
      latitude: item.latitude,
      longitude: item.longitude,
      zoom: 16,
      isSearchResult: true
    };
    initialCenter.value = targetCoords;
    currentMapCenter.value = {
      latitude: item.latitude,
      longitude: item.longitude
    };
    gpsPanelMode.value = null;
    verifyMapCenterInBrazil(
      {
        latitude: item.latitude,
        longitude: item.longitude
      },
      true
    );
    loadIncidentsIfNotCovered({
      latitude: item.latitude,
      longitude: item.longitude
    });
  };

  const handleSearchSubmit = async () => {
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    if (showSuggestions.value && highlightedIndex.value >= 0 && searchResults.value[highlightedIndex.value]) {
      selectSearchResult(searchResults.value[highlightedIndex.value]);
      return;
    }
    const results = await runAddressSearch(searchQuery.value);
    if (results.length > 0) {
      selectSearchResult(results[0]);
    }
  };

  const handleDocumentClick = (e) => {
    if (searchContainerRef.value && !searchContainerRef.value.contains(e.target)) {
      closeSuggestions();
    }
    if (helpMenuRef.value && !helpMenuRef.value.contains(e.target)) {
      isHelpMenuOpen.value = false;
    }
    if (
      isLegendOpen.value &&
      legendPopoverRef.value &&
      !legendPopoverRef.value.contains(e.target) &&
      legendToggleRef.value &&
      !legendToggleRef.value.contains(e.target)
    ) {
      isLegendOpen.value = false;
    }
  };

const getDistanceKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const isValidBounds = (b) =>
  Boolean(b) &&
  [b.north, b.south, b.east, b.west].every((v) => Number.isFinite(Number(v)));

const getBoundsCenter = (b) =>
  b?.center && Number.isFinite(b.center.latitude) && Number.isFinite(b.center.longitude)
    ? b.center
    : { latitude: (b.north + b.south) / 2, longitude: (b.east + b.west) / 2 };

// Mesmo cálculo do firebaseService: raio = distância centro→canto + 5 km (mín. 5 km, máx. 80 km)
const getCoverageRadiusKm = (center, bounds) => {
  if (!center || !isValidBounds(bounds)) return 5;
  const cornerKm = getDistanceKm(center.latitude, center.longitude, bounds.north, bounds.east);
  return Math.min(Math.max(cornerKm + 5, 5), 80);
};

// Zoom suficientemente aproximado para buscar ocorrências (independe do tamanho da tela)
const isBoundsZoomedEnough = (bounds) => {
  if (!isValidBounds(bounds)) return false;
  const center = getBoundsCenter(bounds);
  return getDistanceKm(center.latitude, center.longitude, bounds.north, bounds.east) <= MAX_FETCH_CORNER_KM;
};

const getValidLoadedAreas = () => {
  const now = Date.now();
  return loadedAreas.value.filter((area) => now - area.fetchedAt < LOADED_AREA_TTL_MS);
};

// A tela está coberta se os 4 cantos estão dentro de uma mesma área já consultada (e ainda válida)
const isBoundsCovered = (bounds) => {
  if (!isValidBounds(bounds)) return false;
  const corners = [
    [bounds.north, bounds.east],
    [bounds.north, bounds.west],
    [bounds.south, bounds.east],
    [bounds.south, bounds.west]
  ];
  return getValidLoadedAreas().some((area) =>
    corners.every(([lat, lng]) => getDistanceKm(area.latitude, area.longitude, lat, lng) <= area.radiusKm)
  );
};

// Para pontos isolados (GPS/endereço) exige uma margem de 2 km dentro de uma área já consultada
const isPointCovered = (point, marginKm = 2) => {
  if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return false;
  return getValidLoadedAreas().some(
    (area) => getDistanceKm(area.latitude, area.longitude, point.latitude, point.longitude) + marginKm <= area.radiusKm
  );
};

const needsRegionRefresh = computed(() => {
  if (filterScope.value !== 'nearby') return false;
  if (isLoadingSheet.value) return false;
  const bounds = mapBounds.value;
  if (!isBoundsZoomedEnough(bounds)) return false;
  return !isBoundsCovered(bounds);
});

const showRefreshButton = computed(
  () => needsRegionRefresh.value && !isAnyModalOpen.value && !isWaitingForInitialAd.value
);

const clearAutoRefreshTimer = () => {
  if (autoRefreshTimer) {
    clearTimeout(autoRefreshTimer);
    autoRefreshTimer = null;
  }
};

// Atualiza sozinho quando o mapa fica parado por 3s numa região ainda não consultada.
// O botão "Atualizar região" continua disponível para quem não quiser esperar.
const scheduleAutoRegionRefresh = () => {
  clearAutoRefreshTimer();
  if (!needsRegionRefresh.value) return;
  autoRefreshTimer = setTimeout(() => {
    autoRefreshTimer = null;
    if (!needsRegionRefresh.value || isAnyModalOpen.value) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    handleRegionButtonClick();
  }, AUTO_REFRESH_IDLE_MS);
};

const handleBoundsChange = (bounds) => {
  mapBounds.value = bounds;
  if (bounds?.center) {
    currentMapCenter.value = bounds.center;
    verifyMapCenterInBrazil(bounds.center, false);
  }
  // Movimentações dentro de uma área já consultada usam os pinos em memória (0 leituras).
  // Fora dela, o botão "Atualizar região" aparece e a busca dispara sozinha após 3s parado.
  scheduleAutoRegionRefresh();
};

// Não consulta com modal aberto; ao fechar, rearma a atualização automática se ainda for necessária
watch(isAnyModalOpen, (open) => {
  if (open) {
    clearAutoRefreshTimer();
  } else {
    scheduleAutoRegionRefresh();
  }
});

const selectedIncidentType = ref('all'); // 'all' | 'urbana' | 'transito'

// Preserva posição, zoom, filtros e pinos em memória ao navegar via SPA no app instalado
// (ex.: Dúvidas? → Sobre o Multei → botão Voltar), evitando recarregar/recentralizar o mapa.
const MAP_SESSION_SNAPSHOT_TTL_MS = 30 * 60 * 1000;
const mapSessionSnapshot = useState('multei_map_session_snapshot', () => null);
const hasExplicitShareQuery = Boolean(
  route.query?.p ||
    (route.query?.lat !== undefined && route.query?.lng !== undefined)
);
const restoredFromMapSnapshot = ref(false);

const persistMapSessionSnapshot = () => {
  const center = currentMapCenter.value || initialCenter.value;
  if (!center || !Number.isFinite(Number(center.latitude)) || !Number.isFinite(Number(center.longitude))) {
    return;
  }
  const zoom = Number(mapBounds.value?.zoom ?? initialCenter.value?.zoom) || 15;
  mapSessionSnapshot.value = {
    center: {
      latitude: Number(center.latitude),
      longitude: Number(center.longitude),
      zoom,
      isSearchResult: true
    },
    bounds: mapBounds.value ? { ...mapBounds.value } : null,
    incidents: Array.isArray(incidents.value) ? [...incidents.value] : [],
    loadedAreas: Array.isArray(loadedAreas.value) ? [...loadedAreas.value] : [],
    hasLoadedOnce: Boolean(hasLoadedOnce.value),
    viewMode: viewMode.value,
    selectedIncidentType: selectedIncidentType.value,
    selectedStatusFilter: selectedStatusFilter.value,
    locationState: locationState.value,
    lastKnownUserGps: lastKnownUserGps.value ? { ...lastKnownUserGps.value } : null,
    isUserGpsInBrazil: isUserGpsInBrazil.value,
    isMapCenterInBrazil: isMapCenterInBrazil.value,
    savedAt: Date.now()
  };
};

const handleStandaloneHelpLinkClick = () => {
  isHelpMenuOpen.value = false;
  persistMapSessionSnapshot();
};

if (
  !hasExplicitShareQuery &&
  mapSessionSnapshot.value &&
  mapSessionSnapshot.value.center &&
  Date.now() - Number(mapSessionSnapshot.value.savedAt || 0) < MAP_SESSION_SNAPSHOT_TTL_MS
) {
  const snap = mapSessionSnapshot.value;
  initialCenter.value = { ...snap.center };
  currentMapCenter.value = {
    latitude: snap.center.latitude,
    longitude: snap.center.longitude
  };
  if (snap.bounds) {
    mapBounds.value = { ...snap.bounds };
  }
  if (Array.isArray(snap.incidents) && snap.incidents.length > 0) {
    incidents.value = applyLocalIncidentCachePatches([...snap.incidents]);
  }
  if (Array.isArray(snap.loadedAreas) && snap.loadedAreas.length > 0) {
    loadedAreas.value = [...snap.loadedAreas];
  }
  hasLoadedOnce.value = Boolean(snap.hasLoadedOnce);
  if (snap.viewMode === 'map' || snap.viewMode === 'list') {
    viewMode.value = snap.viewMode;
  }
  if (snap.selectedIncidentType) {
    selectedIncidentType.value = snap.selectedIncidentType;
  }
  if (snap.selectedStatusFilter) {
    selectedStatusFilter.value = snap.selectedStatusFilter;
  }
  if (snap.locationState && snap.locationState !== 'requesting') {
    locationState.value = snap.locationState;
  }
  if (snap.lastKnownUserGps) {
    lastKnownUserGps.value = { ...snap.lastKnownUserGps };
  }
  isUserGpsInBrazil.value = Boolean(snap.isUserGpsInBrazil);
  isMapCenterInBrazil.value = Boolean(snap.isMapCenterInBrazil);
  restoredFromMapSnapshot.value = true;
}

const selectedIncidentTypeShortLabel = computed(() => {
  if (selectedIncidentType.value === 'transito') return 'Trânsito';
  if (selectedIncidentType.value === 'urbana') return 'Urbana';
  return 'Todas';
});

const normalizeAddressToken = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

const getIncidentNaturezaBucket = (inc) =>
  String(inc?.natureza || '').trim().toLowerCase() === 'urbana' ? 'urbana' : 'transito';

const getNormalizedIncidentAddressKey = (inc) => {
  const rua = normalizeAddressToken(inc?.rua);
  if (!rua) return '';
  const bairro = normalizeAddressToken(inc?.bairro);
  const cidade = normalizeAddressToken(inc?.cidade);
  const estado = normalizeAddressToken(inc?.estado);
  return `${getIncidentNaturezaBucket(inc)}__${rua}|${bairro}|${cidade}|${estado}`;
};

const groupDuplicateIncidents = (rawList) => {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];

  const validList = rawList.filter(Boolean);
  if (validList.length === 0) return [];

  const byId = new Map();
  for (const inc of validList) {
    if (inc?.id) {
      byId.set(String(inc.id).trim(), inc);
    }
  }

  const resolveRootKey = (inc) => {
    const ownId = inc?.id ? String(inc.id).trim() : '';
    if (!inc?.possivel_duplicidade) {
      return ownId || `${inc.latitude}_${inc.longitude}_${inc.timestamp}`;
    }

    let parentId = inc?.duplicidade_de_id ? String(inc.duplicidade_de_id).trim() : '';

    if (parentId) {
      const visited = new Set([ownId]);
      while (parentId && byId.has(parentId) && !visited.has(parentId)) {
        visited.add(parentId);
        const parentObj = byId.get(parentId);
        const nextParent =
          parentObj?.possivel_duplicidade && parentObj?.duplicidade_de_id
            ? String(parentObj.duplicidade_de_id).trim()
            : '';
        if (nextParent) {
          parentId = nextParent;
        } else {
          break;
        }
      }
      return parentId;
    }

    // Fallback: se estiver marcado como possível duplicidade sem duplicidade_de_id explícito,
    // procura a ocorrência de trânsito anterior dentro de 10m e 2 minutos
    if (inc?.possivel_duplicidade && String(inc?.natureza || '').toLowerCase() !== 'urbana') {
      const incTime = new Date(inc.timestamp).getTime() || 0;
      for (const other of validList) {
        if (!other || other === inc || !other.id) continue;
        if (other.possivel_duplicidade) continue;
        if (String(other.natureza || '').toLowerCase() === 'urbana') continue;
        const otherTime = new Date(other.timestamp).getTime() || 0;
        const diffMs = Math.abs(incTime - otherTime);
        if (diffMs <= 2 * 60 * 1000) {
          const distMeters = getDistanceKm(inc.latitude, inc.longitude, other.latitude, other.longitude) * 1000;
          if (distMeters <= 10) {
            return String(other.id).trim();
          }
        }
      }
    }

    return ownId || `${inc.latitude}_${inc.longitude}_${inc.timestamp}`;
  };

  // Agrupa ocorrências da mesma natureza por endereço normalizado igual (Rua + Número + Bairro + Cidade)
  // ou coordenadas no mesmo ponto (< 15m) ou vínculo direto de duplicidade
  const n = validList.length;
  const parentIdx = Array.from({ length: n }, (_, i) => i);
  const findRoot = (i) => {
    let curr = i;
    while (parentIdx[curr] !== curr) {
      parentIdx[curr] = parentIdx[parentIdx[curr]];
      curr = parentIdx[curr];
    }
    return curr;
  };
  const union = (a, b) => {
    const rootA = findRoot(a);
    const rootB = findRoot(b);
    if (rootA !== rootB) {
      parentIdx[rootB] = rootA;
    }
  };

  const rootKeys = validList.map((inc) => resolveRootKey(inc));
  const addrKeys = validList.map((inc) => getNormalizedIncidentAddressKey(inc));
  const natBuckets = validList.map((inc) => getIncidentNaturezaBucket(inc));

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (rootKeys[i] && rootKeys[i] === rootKeys[j]) {
        union(i, j);
        continue;
      }
      if (natBuckets[i] !== natBuckets[j]) continue;

      if (addrKeys[i] && addrKeys[i] === addrKeys[j]) {
        union(i, j);
        continue;
      }

      const distMeters =
        getDistanceKm(
          Number(validList[i].latitude),
          Number(validList[i].longitude),
          Number(validList[j].latitude),
          Number(validList[j].longitude)
        ) * 1000;
      if (Number.isFinite(distMeters) && distMeters < 15) {
        union(i, j);
      }
    }
  }

  const addressBucketsMap = new Map();
  for (let i = 0; i < n; i++) {
    const r = findRoot(i);
    if (!addressBucketsMap.has(r)) {
      addressBucketsMap.set(r, []);
    }
    addressBucketsMap.get(r).push(validList[i]);
  }

  const finalGroups = [];

  for (const [, bucket] of addressBucketsMap.entries()) {
    if (bucket.length > 3) {
      // Mais de 3 denúncias (4+) no mesmo endereço/ponto e mesma natureza: agrupa em 1 pin único
      finalGroups.push(bucket);
    } else {
      // Até 3 denúncias no mesmo endereço: mantém separadas, exceto possíveis duplicidades (que já agrupam com 2+)
      const dupMap = new Map();
      for (const inc of bucket) {
        const k = resolveRootKey(inc);
        if (!dupMap.has(k)) {
          dupMap.set(k, []);
        }
        dupMap.get(k).push(inc);
      }
      for (const [, dupGroup] of dupMap.entries()) {
        finalGroups.push(dupGroup);
      }
    }
  }

  const groupedResult = [];
  const occupiedCoordsCount = new Map();

  for (const group of finalGroups) {
    if (group.length === 1) {
      const item = group[0];
      const coordKey = `${Number(item.latitude).toFixed(5)}_${Number(item.longitude).toFixed(5)}`;
      const seenCount = occupiedCoordsCount.get(coordKey) || 0;
      occupiedCoordsCount.set(coordKey, seenCount + 1);

      // Se dois pins desagrupados tiverem exatamente a mesma coordenada, aplica um leve deslocamento visual (~3.5m) para exibir os pins lado a lado
      const angle = (seenCount * Math.PI) / 3;
      const offsetLat = seenCount > 0 ? Math.sin(angle) * 0.000032 : 0;
      const offsetLng = seenCount > 0 ? Math.cos(angle) * 0.000032 : 0;

      groupedResult.push({
        ...item,
        latitude: Number(item.latitude) + offsetLat,
        longitude: Number(item.longitude) + offsetLng,
        groupItems: [item],
        groupCount: 1
      });
    } else {
      // Ordena em ordem decrescente de data/hora (da ocorrência mais recente para a mais antiga)
      const sortedGroup = [...group].sort((a, b) => {
        const timeA = new Date(a.timestamp).getTime() || 0;
        const timeB = new Date(b.timestamp).getTime() || 0;
        return timeB - timeA;
      });

      const primary = sortedGroup[0];
      const coordKey = `${Number(primary.latitude).toFixed(5)}_${Number(primary.longitude).toFixed(5)}`;
      const seenCount = occupiedCoordsCount.get(coordKey) || 0;
      occupiedCoordsCount.set(coordKey, seenCount + 1);

      const angle = (seenCount * Math.PI) / 3;
      const offsetLat = seenCount > 0 ? Math.sin(angle) * 0.000032 : 0;
      const offsetLng = seenCount > 0 ? Math.cos(angle) * 0.000032 : 0;

      groupedResult.push({
        ...primary,
        latitude: Number(primary.latitude) + offsetLat,
        longitude: Number(primary.longitude) + offsetLng,
        groupItems: sortedGroup,
        groupCount: sortedGroup.length
      });
    }
  }

  return groupedResult;
};

const isIncidentItemResolved = (inc) => {
  if (!inc) return false;
  if (inc.resolvido === true || inc.resolved === true) return true;
  const st = String(inc.status_resolucao || inc.status || '').trim().toLowerCase();
  return st === 'resolvido' || st === 'resolvida' || st === 'aprovado';
};

const countPinValidIncidents = (inc) => {
  const items = Array.isArray(inc?.groupItems) && inc.groupItems.length > 0 ? inc.groupItems : [inc];
  const nonDupCount = items.filter((item) => !item?.possivel_duplicidade).length;
  return Math.max(1, nonDupCount);
};

const filteredIncidents = computed(() => {
  const byType =
    selectedIncidentType.value === 'all'
      ? incidents.value
      : incidents.value.filter((inc) => {
          const isUrbana = String(inc?.natureza || '').trim().toLowerCase() === 'urbana';
          if (selectedIncidentType.value === 'urbana') return isUrbana;
          if (selectedIncidentType.value === 'transito') return !isUrbana;
          return true;
        });

  const byStatus =
    selectedStatusFilter.value === 'all'
      ? byType
      : byType.filter((inc) => {
          const resolved = isIncidentItemResolved(inc);
          return selectedStatusFilter.value === 'resolved' ? resolved : !resolved;
        });

  // F40: unifica o total válido exibido no pino com a contagem "X na região" do topo
  return groupDuplicateIncidents(byStatus).map((pin) => ({
    ...pin,
    displayGroupCount: countPinValidIncidents(pin)
  }));
});

const visiblePins = computed(() => {
  const sourceList = filteredIncidents.value;
  if (!mapBounds.value) return sourceList;
  const { north, south, east, west } = mapBounds.value;
  return sourceList.filter((inc) => {
    const lat = Number(inc.latitude);
    const lng = Number(inc.longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return false;
    const inLat = lat >= south && lat <= north;
    const inLng = west <= east ? lng >= west && lng <= east : lng >= west || lng <= east;
    return inLat && inLng;
  });
});

const visibleIncidentsCount = computed(() =>
  visiblePins.value.reduce((acc, inc) => acc + (inc.displayGroupCount || countPinValidIncidents(inc)), 0)
);

const getPinListBadgeClass = (pin) => {
  const items = Array.isArray(pin?.groupItems) && pin.groupItems.length > 0 ? pin.groupItems : [pin];
  if (items.every((item) => isIncidentItemResolved(item))) return 'is-resolved';
  return String(pin?.natureza || '').trim().toLowerCase() === 'urbana' ? 'is-urban' : 'is-traffic';
};

const getPinListBadgeLabel = (pin) => {
  const cls = getPinListBadgeClass(pin);
  if (cls === 'is-resolved') return 'Resolvida';
  if (cls === 'is-urban') return 'Mobilidade urbana';
  return 'Infração de trânsito';
};

const getPinEstablishmentBadge = (pin) => {
  const items = Array.isArray(pin?.groupItems) && pin.groupItems.length > 0 ? pin.groupItems : [pin];
  const states = items.map((item) => resolveEstablishmentPublicState(item));
  if (states.includes('atuou')) return getEstablishmentBadgeMeta('atuou');
  if (states.includes('notificada')) return getEstablishmentBadgeMeta('notificada');
  if (states.includes('sem_atuacao')) return getEstablishmentBadgeMeta('sem_atuacao');
  return null;
};

const formatPinListAddress = (pin) => {
  if (pin?.rua) {
    return [pin.rua, pin.numero].filter(Boolean).join(', ') + (pin.bairro ? ` — ${pin.bairro}` : '');
  }
  return pin?.description || 'Endereço em verificação';
};

const formatPinListCity = (pin) => {
  return [pin?.cidade, pin?.estado].filter(Boolean).join(' - ') || 'Brasil';
};

const formatPinListDate = (timestamp) => {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const focusPinOnMap = (pin) => {
  if (!pin) return;
  viewMode.value = 'map';
  const lat = Number(pin.latitude);
  const lng = Number(pin.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    nextTick(() => {
      mapDisplayRef.value?.centerOnCoords?.(lat, lng, 17);
    });
  }
};

const listViewPaddingStyle = computed(() =>
  viewMode.value === 'list'
    ? {}
    : { paddingBottom: `${Math.max(100, mapBottomPaddingPx.value + 20)}px` }
);

const mapStatusPillText = computed(() => {
  if (isWaitingForInitialAd.value || isAnyModalOpen.value || isConsentVisible.value || gpsPanelMode.value) return '';
  if (loadIncidentsError.value || isLoadingSheet.value) return '';
  const bounds = mapBounds.value;
  if (!isValidBounds(bounds)) return '';
  if (!isBoundsZoomedEnough(bounds)) {
    return 'Aproxime o mapa para ver as ocorrências';
  }
  if (!hasLoadedOnce.value || needsRegionRefresh.value) return '';
  if (visibleIncidentsCount.value === 0) {
    return selectedIncidentType.value === 'all' && selectedStatusFilter.value === 'all'
      ? 'Nenhuma ocorrência na região'
      : 'Nenhuma ocorrência com este filtro na região';
  }
  return '';
});

const handleMarkerClick = (incident) => {
  selectedIncident.value = incident;
};

const handleIncidentCreated = (newIncident) => {
  hasCreatedIncident.value = true;
  if (newIncident?.id) {
    // Mantém a ocorrência recém-criada mesmo que uma consulta seguinte venha de um cache anterior a ela
    locallyAddedIncidentIds.add(String(newIncident.id).trim());
  }
  if (newIncident?.ativo !== false) {
    incidents.value = [
      newIncident,
      ...incidents.value.filter((inc) => inc.id !== newIncident.id)
    ];
  }
  initialCenter.value = {
    latitude: newIncident.latitude,
    longitude: newIncident.longitude
  };
};

// Atualização imutável vinda do modal de detalhes (ex.: envio de foto de resolução — F76)
const handleIncidentUpdated = (updatedData) => {
  if (!updatedData || typeof updatedData !== 'object' || !updatedData.id) return;
  const targetId = String(updatedData.id).trim();
  const { groupItems, groupCount, displayGroupCount, initialPageIndex, ...cleanPatch } = updatedData;
  incidents.value = incidents.value.map((inc) =>
    inc?.id && String(inc.id).trim() === targetId ? { ...inc, ...cleanPatch, id: inc.id } : inc
  );
  if (selectedIncident.value) {
    const cur = selectedIncident.value;
    if (Array.isArray(cur.groupItems) && cur.groupItems.length > 0) {
      const nextItems = cur.groupItems.map((item) =>
        item?.id && String(item.id).trim() === targetId ? { ...item, ...cleanPatch, id: item.id } : item
      );
      selectedIncident.value = {
        ...cur,
        ...(cur.id && String(cur.id).trim() === targetId ? cleanPatch : {}),
        groupItems: nextItems
      };
    } else if (cur.id && String(cur.id).trim() === targetId) {
      selectedIncident.value = { ...cur, ...cleanPatch, id: cur.id };
    }
  }
};

// Ao reportar, a ocorrência NÃO sai do mapa: passa a ficar "Em revisão de denúncia" (foto oculta).
// Atualiza o item em memória pelo id com os campos devolvidos pelo modal.
const handleIncidentReported = (reportedData) => {
  const updated = reportedData && typeof reportedData === 'object' ? reportedData : null;
  const targetId = updated?.id
    ? String(updated.id).trim()
    : (typeof reportedData === 'string' ? reportedData.trim() : '');
  if (!targetId) return;

  incidents.value = incidents.value.map((inc) => {
    if (!inc?.id || String(inc.id).trim() !== targetId) return inc;
    const { groupItems, groupCount, initialPageIndex, ...cleanUpdate } = updated || {};
    return { ...inc, ...cleanUpdate, id: inc.id };
  });
};

// Mescla o resultado de uma área consultada com o que já está em memória:
// - itens retornados substituem os existentes (mesmo id);
// - itens que estavam DENTRO da área consultada e não voltaram são removidos (desativados/excluídos);
// - itens fora da área (de outras regiões já carregadas) são mantidos.
const mergeIncidentsForArea = (freshList, areaCenter, radiusKm) => {
  const fresh = Array.isArray(freshList) ? freshList.filter(Boolean) : [];
  const freshIds = new Set(fresh.filter((inc) => inc?.id).map((inc) => String(inc.id).trim()));
  const kept = incidents.value.filter((inc) => {
    const id = inc?.id ? String(inc.id).trim() : '';
    if (id && freshIds.has(id)) return false;
    if (id && locallyAddedIncidentIds.has(id)) return true;
    const lat = Number(inc?.latitude);
    const lng = Number(inc?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !areaCenter) return true;
    return getDistanceKm(areaCenter.latitude, areaCenter.longitude, lat, lng) > radiusKm;
  });
  incidents.value = [...fresh, ...kept];
};

const registerLoadedArea = (center, radiusKm) => {
  if (!center || !Number.isFinite(center.latitude) || !Number.isFinite(center.longitude)) return;
  loadedAreas.value = [
    { latitude: center.latitude, longitude: center.longitude, radiusKm, fetchedAt: Date.now() },
    ...getValidLoadedAreas()
  ].slice(0, MAX_LOADED_AREAS);
};

let latestLoadRequestId = 0;

const loadIncidents = async (
  scope = filterScope.value,
  customCenter = null,
  customBounds = null,
  forceRefresh = false
) => {
  const targetBounds = customBounds || mapBounds.value;
  const targetCenter = customCenter || targetBounds?.center || currentMapCenter.value;
  if (!targetCenter || !Number.isFinite(targetCenter.latitude) || !Number.isFinite(targetCenter.longitude)) {
    return;
  }

  clearAutoRefreshTimer();
  const requestId = ++latestLoadRequestId;
  isLoadingSheet.value = true;
  loadIncidentsError.value = '';
  filterScope.value = scope;

  // Se customCenter foi passado explicitamente (ex: busca de endereço ou GPS inicial)
  // antes do mapa reposicionar os bounds, verifica se o targetCenter está dentro dos bounds atuais
  const centerInsideBounds =
    isValidBounds(targetBounds) &&
    targetCenter.latitude >= targetBounds.south &&
    targetCenter.latitude <= targetBounds.north &&
    targetCenter.longitude >= targetBounds.west &&
    targetCenter.longitude <= targetBounds.east;
  const queryBounds = centerInsideBounds ? targetBounds : null;
  const coverageRadiusKm = getCoverageRadiusKm(targetCenter, queryBounds);

  if (queryBounds) {
    lastQueriedBounds.value = {
      north: queryBounds.north,
      south: queryBounds.south,
      east: queryBounds.east,
      west: queryBounds.west
    };
  }

  try {
    const firebaseIncidents = await fetchIncidentsByVisibleArea({
      bounds: queryBounds,
      center: targetCenter,
      radiusKm: 5,
      forceRefresh
    });

    if (requestId !== latestLoadRequestId) return;
    mergeIncidentsForArea(firebaseIncidents, targetCenter, coverageRadiusKm);
    registerLoadedArea(targetCenter, coverageRadiusKm);
    hasLoadedOnce.value = true;
  } catch (e) {
    if (requestId !== latestLoadRequestId) return;
    console.warn('Não foi possível sincronizar com o Firebase no momento:', e?.message || e);
    loadIncidentsError.value = 'Não foi possível carregar as ocorrências desta região.';
  } finally {
    if (requestId === latestLoadRequestId) {
      isLoadingSheet.value = false;
    }
  }
};

// Carrega apenas se o ponto ainda não estiver dentro de uma área consultada recentemente
const loadIncidentsIfNotCovered = (center) => {
  if (isPointCovered(center)) return Promise.resolve();
  return loadIncidents('nearby', center);
};

const handleRegionButtonClick = () => {
  if (!isBoundsZoomedEnough(mapBounds.value)) return;
  loadIncidents('nearby', currentMapCenter.value, mapBounds.value, true);
};

const setFilterScope = (scope) => {
  if (filterScope.value === scope) return;
  loadIncidents(scope);
};

const handleUserLocationFound = (coords) => {
  lastKnownUserGps.value = { latitude: Number(coords.latitude), longitude: Number(coords.longitude) };
  initialCenter.value = coords;
  currentMapCenter.value = coords;
  locationState.value = 'granted';
  gpsPanelMode.value = null;
  gpsErrorMessage.value = '';
  verifyUserGpsInBrazil(coords);
  verifyMapCenterInBrazil(coords, true);
  loadIncidentsIfNotCovered(coords);
};

const GPS_UNAVAILABLE_MSG =
  'Não foi possível obter sua localização agora. Verifique se a localização do aparelho está ligada e tente novamente, ou busque um endereço.';

const queryGeoPermissionState = async () => {
  if (geoPermissionStatus?.state) return geoPermissionStatus.state;
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) return 'unknown';
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status?.state || 'unknown';
  } catch {
    return 'unknown';
  }
};

// Solicita a localização SOMENTE por ação da pessoa (ou silenciosamente quando a permissão já foi concedida).
// Em caso de falha não consulta o Firestore em uma região padrão.
const requestLocation = async () => {
  if (locationState.value === 'requesting') return;
  locationState.value = 'requesting';
  gpsErrorMessage.value = '';
  try {
    const coords = await requestUserLocation();
    lastKnownUserGps.value = { latitude: Number(coords.latitude), longitude: Number(coords.longitude) };
    initialCenter.value = coords;
    currentMapCenter.value = coords;
    locationState.value = 'granted';
    gpsPanelMode.value = null;
    verifyUserGpsInBrazil(coords);
    verifyMapCenterInBrazil(coords, true);
    await loadIncidentsIfNotCovered(coords);
  } catch (err) {
    console.warn('[multei] Permissão de geolocalização recusada ou indisponível:', err?.message || err);
    const isDenied = Number(err?.code) === 1 || (await queryGeoPermissionState()) === 'denied';
    if (isDenied) {
      locationState.value = 'denied';
      gpsPanelMode.value = 'denied';
    } else {
      locationState.value = 'unavailable';
      gpsPanelMode.value = 'prompt';
      gpsErrorMessage.value = GPS_UNAVAILABLE_MSG;
    }
  }
};

const handleGpsActivateClick = async () => {
  if (locationState.value === 'granted' || locationState.value === 'requesting') {
    return;
  }
  if (locationState.value === 'denied') {
    const state = await queryGeoPermissionState();
    if (state === 'denied') {
      // O navegador não mostra o pedido de novo: exibe/oculta as instruções para liberar
      gpsPanelMode.value = gpsPanelMode.value === 'denied' ? null : 'denied';
      return;
    }
  }
  await requestLocation();
};

const retryGpsAfterDenied = async () => {
  if (isRetryingGps.value) return;
  isRetryingGps.value = true;
  gpsErrorMessage.value = '';
  try {
    const state = await queryGeoPermissionState();
    if (state === 'denied') {
      gpsErrorMessage.value = 'A localização ainda está bloqueada no navegador. Siga os passos acima e tente novamente.';
      return;
    }
    await requestLocation();
  } finally {
    isRetryingGps.value = false;
  }
};

const handleMapLocationError = ({ code } = {}) => {
  if (Number(code) === 1) {
    locationState.value = 'denied';
    gpsPanelMode.value = 'denied';
  } else {
    gpsPanelMode.value = 'prompt';
    gpsErrorMessage.value = GPS_UNAVAILABLE_MSG;
  }
};

const dismissGpsPanel = () => {
  gpsPanelMode.value = null;
  gpsErrorMessage.value = '';
};

const focusAddressSearch = () => {
  dismissGpsPanel();
  requestAnimationFrame(() => {
    searchInputRef.value?.focus?.();
  });
};

let geoPermissionStatus = null;
const handleGeoPermissionChange = () => {
  if (!geoPermissionStatus) return;
  if (geoPermissionStatus.state === 'denied') {
    locationState.value = 'denied';
  } else if (geoPermissionStatus.state === 'prompt') {
    locationState.value = 'idle';
    if (gpsPanelMode.value === 'denied') {
      gpsPanelMode.value = 'prompt';
      gpsErrorMessage.value = '';
    }
  } else if (geoPermissionStatus.state === 'granted') {
    requestLocation();
  }
};

// Ajuste dinâmico dos botões inferiores e padding real do Google Maps (F16)
const bottomAdOffset = ref(0);
const viewportHeightPx = ref(0);
// F27: monta o mapa imediatamente sem atraso artificial de 1,2s (usa reserva antecipada do anúncio âncora)
const isWaitingForInitialAd = ref(false);
let adMutationObserver = null;
let adCheckInterval = null;
let adRafId = null;
let initialAdWaitTimer = null;
let initialAdPollInterval = null;
const adFollowUpTimers = [];

const measureBottomChrome = () => {
  bottomZoneHeightPx.value = bottomZoneRef.value ? Math.ceil(bottomZoneRef.value.getBoundingClientRect().height) : 0;
  consentBarHeightPx.value = consentBarRef.value ? Math.ceil(consentBarRef.value.getBoundingClientRect().height) : 0;
};

const mapBottomPaddingPx = computed(() => {
  const chromeTotal = bottomZoneHeightPx.value + consentBarHeightPx.value;
  return Math.max(effectiveBottomOffset.value, chromeTotal);
});

const fullscreenPageStyle = computed(() => {
  const dynamicHeight = viewportHeightPx.value > 0 ? `${viewportHeightPx.value}px` : '100dvh';
  return {
    position: 'relative',
    width: '100%',
    '--multei-app-height': dynamicHeight,
    height: dynamicHeight,
    minHeight: dynamicHeight,
    maxHeight: dynamicHeight,
    overflow: 'hidden',
    background: 'var(--mp-bg, #f1f5f9)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between'
  };
});

// Reserva antecipada do espaço do anúncio âncora (anti-clique acidental):
// com consentimento total, os botões já nascem ACIMA da área onde o anúncio vai aparecer.
// Quando o anúncio é medido, passa a valer a altura real; se ele não aparecer em até 6s,
// a reserva é liberada e os botões DESCEM (sentido seguro: o toque cai no mapa, não no anúncio).
const AD_RESERVE_MOBILE_PX = 100;
const AD_RESERVE_DESKTOP_PX = 120;
const AD_RESERVE_MAX_WAIT_MS = 6000;
const adReservePx = ref(0);
let adReserveTimer = null;

const releaseAdSpaceReservation = () => {
  if (adReserveTimer) {
    clearTimeout(adReserveTimer);
    adReserveTimer = null;
  }
  adReservePx.value = 0;
};

const startAdSpaceReservation = () => {
  if (typeof window === 'undefined') return;
  try {
    if (window.self !== window.top) return;
  } catch {
    return;
  }
  if (getMulteiConsent() !== 'all') return;
  adReservePx.value = window.innerWidth < 768 ? AD_RESERVE_MOBILE_PX : AD_RESERVE_DESKTOP_PX;
  if (adReserveTimer) clearTimeout(adReserveTimer);
  adReserveTimer = setTimeout(releaseAdSpaceReservation, AD_RESERVE_MAX_WAIT_MS);
};

const effectiveBottomOffset = computed(() => Math.max(bottomAdOffset.value, adReservePx.value));

const bottomActionContainerStyle = computed(() => {
  if (effectiveBottomOffset.value <= 0) return undefined;
  return {
    paddingBottom: `calc(${effectiveBottomOffset.value + 12}px + env(safe-area-inset-bottom, 0px))`
  };
});

const syncViewportHeight = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const innerH = window.innerHeight || document.documentElement.clientHeight || 0;
  const vvH = window.visualViewport?.height ? Math.round(window.visualViewport.height) : 0;
  const nextHeight = vvH > 0 && innerH > 0 ? Math.min(innerH, vvH) : (vvH || innerH);
  if (nextHeight > 0 && viewportHeightPx.value !== nextHeight) {
    viewportHeightPx.value = nextHeight;
  }
};

const hasAdSenseContainerInDom = () => {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.querySelector(
      'ins.adsbygoogle[data-anchor-status], ins.adsbygoogle[data-ad-status], div[id^="google_ads_iframe"], iframe[id^="aswift_"]'
    )
  );
};

const keepViewportAtTopWhenMapActive = () => {
  if (typeof window === 'undefined') return;
  if (!isWaitingForInitialAd.value && !isAnyModalOpen.value && window.scrollY > 0) {
    window.scrollTo(0, 0);
  }
};

const waitForAdSenseDuringLoadingScreen = () => {
  if (typeof window === 'undefined') {
    isWaitingForInitialAd.value = false;
    return Promise.resolve();
  }
  // F27: modo de pré-visualização só com query param explícito `?adsense_preview=1` em iframe
  let explicitPreview = false;
  try {
    explicitPreview =
      window.self !== window.top &&
      new URLSearchParams(window.location.search).get('adsense_preview') === '1';
  } catch {
    explicitPreview = false;
  }
  isWaitingForInitialAd.value = explicitPreview;
  if (!explicitPreview && getMulteiConsent() === 'all') {
    scheduleAdOffsetChecks();
  }
  return Promise.resolve();
};

const calculateBottomAdOffset = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;

  syncViewportHeight();

  const viewportHeight =
    viewportHeightPx.value ||
    window.visualViewport?.height ||
    window.innerHeight ||
    document.documentElement.clientHeight ||
    0;
  if (!viewportHeight) return 0;

  let maxOffset = 0;

  const candidates = document.querySelectorAll(
    'ins.adsbygoogle, [data-anchor-status], [data-ad-status], div[id^="google_ads_iframe"], iframe[id^="aswift_"]'
  );

  candidates.forEach((node) => {
    const el = node.closest('ins.adsbygoogle, [data-anchor-status]') || node;
    if (!(el instanceof HTMLElement)) return;
    if (el.closest('[data-manual-ad-banner], .modal-backdrop, [role="dialog"]')) {
      return;
    }

    const anchorStatus = el.getAttribute('data-anchor-status');
    const adStatus = el.getAttribute('data-ad-status');
    if (anchorStatus === 'dismissed' || adStatus === 'unfilled') {
      return;
    }

    const style = window.getComputedStyle(el);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      parseFloat(style.opacity || '1') === 0
    ) {
      return;
    }

    let isFixedOrSticky = style.position === 'fixed' || style.position === 'sticky';
    let fixedContainer = el;
    if (!isFixedOrSticky) {
      let parent = el.parentElement;
      while (parent && parent !== document.body && parent !== document.documentElement) {
        const parentStyle = window.getComputedStyle(parent);
        if (parentStyle.position === 'fixed' || parentStyle.position === 'sticky') {
          isFixedOrSticky = true;
          fixedContainer = parent;
          break;
        }
        parent = parent.parentElement;
      }
    }

    if (!isFixedOrSticky) return;

    if (
      fixedContainer.getAttribute('data-anchor-status') === 'dismissed' ||
      fixedContainer.getAttribute('data-ad-status') === 'unfilled'
    ) {
      return;
    }

    const rect = fixedContainer.getBoundingClientRect();

    // Ignora elementos sem dimensão de banner ou anúncios fixos no topo da tela
    if (rect.height < 40 || rect.width < 100) return;
    if (rect.top < viewportHeight * 0.35) return;

    // Mede apenas a altura do corpo do banner efetivamente visível dentro da viewport.
    // Quando o anúncio está fechado/minimizado (apenas a setinha ^ na base), o corpo desliza
    // para baixo da tela (visibleBannerHeight <= ~15px) e o offset retorna 0 (ponto zero = base da tela).
    const visibleBannerHeight = Math.min(viewportHeight, rect.bottom) - rect.top;

    if (visibleBannerHeight > 45 && rect.bottom >= viewportHeight - 30) {
      let highestTop = rect.top;

      const inspectChildRect = (child) => {
        if (!(child instanceof HTMLElement)) return;
        const cStyle = window.getComputedStyle(child);
        if (
          cStyle.display === 'none' ||
          cStyle.visibility === 'hidden' ||
          parseFloat(cStyle.opacity || '1') === 0
        ) {
          return;
        }
        const cRect = child.getBoundingClientRect();
        if (cRect.height > 8 && cRect.width > 8 && cRect.top < highestTop && cRect.top >= rect.top - 48) {
          highestTop = cRect.top;
        }
        if (child.shadowRoot) {
          child.shadowRoot.querySelectorAll('*').forEach(inspectChildRect);
        }
      };

      fixedContainer.querySelectorAll('*').forEach(inspectChildRect);

      // Se a aba de minimizar (seta superior esquerda do AdSense) estiver em iframe/shadow fechado,
      // reserva 28px adicionais acima do container do anúncio para não sobrepor a seta.
      const grippyClearance = highestTop < rect.top ? 0 : 28;
      const occupiedFromBottom = Math.round(viewportHeight - highestTop + grippyClearance);

      if (occupiedFromBottom > maxOffset) {
        maxOffset = occupiedFromBottom;
      }
    }
  });

  return maxOffset;
};

const updateBottomAdOffset = () => {
  const nextOffset = calculateBottomAdOffset();
  if (bottomAdOffset.value !== nextOffset) {
    bottomAdOffset.value = nextOffset;
  }
  // Anúncio real medido: a reserva antecipada deixa de ser necessária
  if (nextOffset > 0 && adReservePx.value > 0) {
    releaseAdSpaceReservation();
  }
};

const scheduleAdOffsetChecks = () => {
  updateBottomAdOffset();
  while (adFollowUpTimers.length) {
    clearTimeout(adFollowUpTimers.pop());
  }
  [60, 180, 350, 600].forEach((delay) => {
    adFollowUpTimers.push(setTimeout(updateBottomAdOffset, delay));
  });
};

const scheduleAdOffsetViaRaf = () => {
  if (typeof window === 'undefined' || adRafId !== null) return;
  adRafId = window.requestAnimationFrame(() => {
    adRafId = null;
    updateBottomAdOffset();
    measureBottomChrome();
  });
};

// F53: observa apenas filhos diretos de document.body e só quando consentimento === 'all'
const startAdMutationObservers = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (getMulteiConsent() !== 'all') return;
  if (!adMutationObserver && typeof MutationObserver !== 'undefined' && document.body) {
    adMutationObserver = new MutationObserver(() => {
      scheduleAdOffsetViaRaf();
    });
    adMutationObserver.observe(document.body, {
      childList: true,
      subtree: false
    });
  }
  if (!adCheckInterval) {
    adCheckInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        updateBottomAdOffset();
      }
    }, 1000);
  }
};

const stopAdMutationObservers = () => {
  if (adRafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(adRafId);
    adRafId = null;
  }
  if (adMutationObserver) {
    adMutationObserver.disconnect();
    adMutationObserver = null;
  }
  if (adCheckInterval) {
    clearInterval(adCheckInterval);
    adCheckInterval = null;
  }
};

const handleViewportMetricsChange = () => {
  syncViewportHeight();
  measureBottomChrome();
  if (getMulteiConsent() === 'all') {
    scheduleAdOffsetChecks();
  }
};

const setupBottomAdObserver = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  syncViewportHeight();
  measureBottomChrome();
  window.addEventListener('resize', handleViewportMetricsChange, { passive: true });
  window.addEventListener('orientationchange', handleViewportMetricsChange, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handleViewportMetricsChange, { passive: true });
  }
  if (typeof ResizeObserver !== 'undefined') {
    bottomResizeObserver = new ResizeObserver(() => {
      measureBottomChrome();
    });
    if (bottomZoneRef.value) bottomResizeObserver.observe(bottomZoneRef.value);
    if (consentBarRef.value) bottomResizeObserver.observe(consentBarRef.value);
  }
  if (getMulteiConsent() === 'all') {
    startAdMutationObservers();
    scheduleAdOffsetChecks();
  }
};

watch([isConsentVisible, gpsPanelMode, viewMode, effectiveBottomOffset], () => {
  nextTick(() => {
    if (bottomResizeObserver) {
      bottomResizeObserver.disconnect();
      if (bottomZoneRef.value) bottomResizeObserver.observe(bottomZoneRef.value);
      if (consentBarRef.value) bottomResizeObserver.observe(consentBarRef.value);
    }
    measureBottomChrome();
  });
});

const cleanupBottomAdObserver = () => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', handleViewportMetricsChange);
    window.removeEventListener('orientationchange', handleViewportMetricsChange);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', handleViewportMetricsChange);
    }
  }
  if (bottomResizeObserver) {
    bottomResizeObserver.disconnect();
    bottomResizeObserver = null;
  }
  stopAdMutationObservers();
  if (initialAdWaitTimer) {
    clearTimeout(initialAdWaitTimer);
    initialAdWaitTimer = null;
  }
  if (initialAdPollInterval) {
    clearInterval(initialAdPollInterval);
    initialAdPollInterval = null;
  }
  while (adFollowUpTimers.length) {
    clearTimeout(adFollowUpTimers.pop());
  }
  releaseAdSpaceReservation();
};

onMounted(async () => {
  isStandaloneApp.value = detectStandaloneMode();
  setupBottomAdObserver();

  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem('multei_consent');
    } catch {}

    const savedConsent = getMulteiConsent();
    if (!savedConsent) {
      isConsentVisible.value = true;
    } else if (savedConsent === 'all') {
      currentConsentChoice.value = 'all';
      startAdSpaceReservation();
      enableNonEssentialCookies(false);
    } else if (savedConsent === 'essentials') {
      currentConsentChoice.value = 'essentials';
      disableNonEssentialCookies();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', handleDocumentClick);
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('multei_gps_disabled');
    } catch {}
  }

  // Mantém a tela "Carregando mapa..." ocupando a viewport inicial enquanto o AdSense
  // inicializa o anúncio âncora no canto inferior antes de montar o canvas do Google Maps
  await waitForAdSenseDuringLoadingScreen();

  if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
    try {
      geoPermissionStatus = await navigator.permissions.query({ name: 'geolocation' });
      geoPermissionStatus.addEventListener('change', handleGeoPermissionChange);
    } catch {}
  }

  unsubscribeMockLiveSync = subscribeToMulteiLiveEvents((evt) => {
    if (isFirebaseMockEnabled()) {
      void loadIncidents(
        filterScope.value,
        currentMapCenter.value || initialCenter.value,
        mapBounds.value,
        true
      );
      return;
    }
    if (evt?.action !== 'revisao') return;
    if (Array.isArray(incidents.value) && incidents.value.length > 0) {
      incidents.value = applyLocalIncidentCachePatches(incidents.value);
    }
    if (selectedIncident.value) {
      const currentSelected = selectedIncident.value;
      const nextGroupItems = Array.isArray(currentSelected.groupItems)
        ? applyLocalIncidentCachePatches(currentSelected.groupItems)
        : undefined;
      const [patchedPrimary] = applyLocalIncidentCachePatches([currentSelected]);
      selectedIncident.value = {
        ...patchedPrimary,
        ...(nextGroupItems ? { groupItems: nextGroupItems } : {})
      };
    }
    const targetId = String(evt?.ocorrenciaId || '').trim();
    const isVisibleInMemory =
      targetId && incidents.value.some((inc) => String(inc?.id || '').trim() === targetId);
    if (isVisibleInMemory && !isAnyModalOpen.value) {
      void loadIncidents(
        filterScope.value,
        currentMapCenter.value || initialCenter.value,
        mapBounds.value,
        true
      );
    }
  });

  const rawShareToken = typeof route.query?.p === 'string' ? route.query.p : '';
  const decodedShare = rawShareToken ? decodeIncidentShareToken(rawShareToken) : null;
  if (rawShareToken && !decodedShare) {
    shareLinkNotice.value = 'Esta ocorrência não está mais disponível ou o link é inválido.';
  }

  const qLat = decodedShare ? decodedShare.latitude : Number(route.query?.lat);
  const qLng = decodedShare ? decodedShare.longitude : Number(route.query?.lng);
  const qZoom = decodedShare ? 18 : Number(route.query?.zoom) || 18;
  if (Number.isFinite(qLat) && Number.isFinite(qLng) && (qLat !== 0 || qLng !== 0)) {
    const targetCoords = {
      latitude: qLat,
      longitude: qLng,
      zoom: qZoom,
      isSearchResult: true
    };
    initialCenter.value = targetCoords;
    currentMapCenter.value = {
      latitude: qLat,
      longitude: qLng
    };
    verifyMapCenterInBrazil(
      {
        latitude: qLat,
        longitude: qLng
      },
      true
    );
    await loadIncidents('nearby', {
      latitude: qLat,
      longitude: qLng
    });

    if (decodedShare && Array.isArray(filteredIncidents.value) && filteredIncidents.value.length > 0) {
      let bestPin = null;
      let bestPageIndex = 0;
      let bestScore = Infinity;

      for (const pin of filteredIncidents.value) {
        const items = Array.isArray(pin.groupItems) && pin.groupItems.length > 0 ? pin.groupItems : [pin];
        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          const itemLat = Number(item?.latitude ?? pin.latitude);
          const itemLng = Number(item?.longitude ?? pin.longitude);
          if (!Number.isFinite(itemLat) || !Number.isFinite(itemLng)) continue;

          const distMeters = getDistanceKm(qLat, qLng, itemLat, itemLng) * 1000;
          if (distMeters > 120) continue;

          let timeDiffMin = 0;
          if (decodedShare.timestampMin && item?.timestamp) {
            const itemMin = Math.floor(new Date(item.timestamp).getTime() / 60000);
            if (Number.isFinite(itemMin)) {
              timeDiffMin = Math.abs(itemMin - decodedShare.timestampMin);
            }
          }

          const score = distMeters + timeDiffMin * 0.5;
          if (score < bestScore) {
            bestScore = score;
            bestPin = pin;
            bestPageIndex = idx;
          }
        }
      }

      if (bestPin) {
        selectedIncident.value = {
          ...bestPin,
          initialPageIndex: bestPageIndex
        };
      } else {
        shareLinkNotice.value = 'Esta ocorrência não está mais disponível ou não foi encontrada nesta região.';
      }
    } else if (decodedShare) {
      shareLinkNotice.value = 'Esta ocorrência não está mais disponível ou não foi encontrada nesta região.';
    }
    return;
  }

  // Retorno via SPA (ex.: Voltar de Sobre / Orientações / Credencial): preserva exatamente
  // posição, zoom, filtros e pinos anteriores sem reexibir pedido de GPS ou recentralizar.
  if (restoredFromMapSnapshot.value) {
    return;
  }

  // Pré-permissão: o pedido nativo de localização NÃO é disparado ao abrir a página.
  // - permissão já concedida: localiza silenciosamente (sem pop-up do navegador);
  // - bloqueada: mostra instruções para liberar;
  // - ainda não decidida: mostra um card explicando o motivo, com "Usar minha localização" ou "Buscar um endereço".
  if (isFirebaseMockEnabled()) {
    await requestLocation();
    return;
  }
  const permissionState = await queryGeoPermissionState();
  if (permissionState === 'granted') {
    await requestLocation();
  } else if (permissionState === 'denied') {
    locationState.value = 'denied';
    gpsPanelMode.value = 'denied';
  } else {
    gpsPanelMode.value = 'prompt';
  }
});

  let unsubscribeMockLiveSync = null;

  onBeforeUnmount(() => {
    persistMapSessionSnapshot();
    cleanupBottomAdObserver();
    disposeRewardedAdSession();
    if (unsubscribeMockLiveSync) {
      unsubscribeMockLiveSync();
      unsubscribeMockLiveSync = null;
    }
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    if (boundsFetchDebounceTimer) clearTimeout(boundsFetchDebounceTimer);
    clearAutoRefreshTimer();
    if (mapCenterCountryTimer) clearTimeout(mapCenterCountryTimer);
    if (typeof document !== 'undefined') {
      document.removeEventListener('pointerdown', handleDocumentClick);
      document.documentElement.classList.remove('multei-modal-scroll-locked');
      document.body?.classList.remove('multei-modal-scroll-locked');
    }
    if (geoPermissionStatus) {
      try {
        geoPermissionStatus.removeEventListener('change', handleGeoPermissionChange);
      } catch {}
      geoPermissionStatus = null;
    }
  });
</script>

<style scoped>
:global(html.multei-map-lock-scroll),
:global(body.multei-map-lock-scroll) {
  scrollbar-width: none;
  -ms-overflow-style: none;
  overscroll-behavior: none;
}

:global(html.multei-map-lock-scroll::-webkit-scrollbar),
:global(body.multei-map-lock-scroll::-webkit-scrollbar) {
  display: none;
  width: 0;
  height: 0;
}

:global(html.multei-modal-scroll-locked),
:global(body.multei-modal-scroll-locked) {
  overflow: hidden;
  overscroll-behavior: none;
}

.multei-page-root {
  position: relative;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--mp-bg, #f1f5f9);
  color: var(--mp-fg, #0f172a);
}

.multei-page-root.is-modal-open {
  max-height: 100vh;
  max-height: 100dvh;
  overflow: hidden;
}

.multei-seo-backdrop {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  pointer-events: none;
}

.multei-fullscreen-page {
  position: fixed;
  inset: 0;
  z-index: 10;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  height: var(--multei-app-height, 100dvh);
  min-height: 100dvh;
  min-height: var(--multei-app-height, 100dvh);
  max-height: 100dvh;
  max-height: var(--multei-app-height, 100dvh);
  overflow: hidden;
  margin: 0;
  padding: 0;
  background: var(--mp-bg, #f1f5f9);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.fullscreen-map-container {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
}

.fullscreen-map-container :deep(.map-display-wrapper) {
  border-radius: 0;
  border: none;
  box-shadow: none;
}

/* Cabeçalho acima da barra de cookies para que sugestões de busca nunca sejam cortadas (F67) */
.top-header-bar {
  position: relative;
  z-index: 55;
  width: 100%;
  padding: 12px 14px 6px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.48rem;
  pointer-events: none;
}

.top-left-controls {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  min-width: 0;
  pointer-events: none;
}

.top-left-controls > * {
  pointer-events: auto;
}

.top-right-controls {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  min-width: 0;
}

.btn-back-home {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-width: 44px;
  height: 44px;
  padding: 0 0.95rem;
  border-radius: 9999px;
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.95));
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  color: var(--mp-fg, #0f172a);
  font-weight: 700;
  font-size: 0.88rem;
  text-decoration: none;
  border: 1px solid var(--mp-border, #cbd5e1);
  box-shadow: var(--mp-shadow-sm);
  flex-shrink: 0;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.btn-back-home:hover {
  background: var(--mp-surface, #ffffff);
  color: var(--mp-brand-ink, #6d0066);
  border-color: var(--mp-brand-border, #c06cb9);
}

.brand-logo-pill {
  height: 44px;
  padding: 0 0.72rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-border, #cbd5e1);
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.95));
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  box-shadow: var(--mp-shadow-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-logo-img {
  display: block;
  height: 26px;
  width: auto;
}

.brand-logo-dark {
  display: none;
}

.multei-page-root.is-dark .brand-logo-light {
  display: none;
}

.multei-page-root.is-dark .brand-logo-dark {
  display: block;
}

.gps-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 44px;
  padding: 0 0.8rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: var(--mp-shadow-sm);
  border: 1px solid var(--mp-border, #cbd5e1);
}

.gps-chip.is-gps {
  background: var(--mp-ok-tint, #ecfdf5);
  color: var(--mp-ok-ink, #14532d);
  border-color: var(--mp-ok-border, #34d399);
}

.gps-chip.is-gps-off {
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.95));
  color: var(--mp-fg, #0f172a);
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.gps-chip.is-gps-off:hover:not(:disabled) {
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
  border-color: var(--mp-brand, #86007d);
}

.gps-chip.is-gps-off:disabled {
  opacity: 0.7;
  cursor: wait;
}

.view-mode-toggle {
  display: inline-flex;
  align-items: center;
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.95));
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border: 1px solid var(--mp-border, #cbd5e1);
  border-radius: 9999px;
  padding: 3px;
  box-shadow: var(--mp-shadow-sm);
}

.view-mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  min-height: 38px;
  padding: 0 0.72rem;
  border: none;
  border-radius: 9999px;
  background: transparent;
  color: var(--mp-muted, #475569);
  font-size: 0.8125rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.view-mode-btn.is-active {
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
}

.address-search-wrapper {
  position: relative;
  width: 100%;
  max-width: 520px;
  pointer-events: auto;
}

.address-search-box {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 46px;
  gap: 0.35rem;
  padding: 2px 4px 2px 0.85rem;
  border-radius: 9999px;
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.96));
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--mp-shadow-sm);
  border: 1.5px solid var(--mp-border, #cbd5e1);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.address-search-box:focus-within {
  border-color: var(--mp-brand, #86007d);
  box-shadow: var(--mp-shadow-md);
}

.search-icon {
  color: var(--mp-brand-ink, #6d0066);
  flex-shrink: 0;
}

.address-search-input {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  border: none;
  background: transparent;
  font-size: 1rem; /* 16px evita auto-zoom no iOS Safari (F42) */
  color: var(--mp-fg, #0f172a);
  font-weight: 500;
}

.address-search-input::placeholder {
  color: var(--mp-muted, #475569);
  font-size: 0.9rem;
  font-weight: 400;
}

.address-search-input::-webkit-search-cancel-button {
  display: none;
}

.search-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--mp-border, #cbd5e1);
  border-top-color: var(--mp-brand, #86007d);
  border-radius: 50%;
  animation: spinSearch 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes spinSearch {
  to {
    transform: rotate(360deg);
  }
}

.btn-clear-search {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--mp-muted, #475569);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-clear-search:hover {
  background: var(--mp-surface-subtle, #e2e8f0);
  color: var(--mp-fg, #0f172a);
}

.btn-submit-search {
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
  border: none;
  border-radius: 9999px;
  min-height: 40px;
  padding: 0 0.95rem;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.16s ease, opacity 0.16s ease;
}

.btn-submit-search:hover:not(:disabled) {
  background: var(--mp-brand-hover, #6a0063);
}

.btn-submit-search:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.address-suggestions-list {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  margin: 0;
  padding: 0.35rem;
  list-style: none;
  background: var(--mp-surface, #ffffff);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  border-radius: 16px;
  box-shadow: var(--mp-shadow-md);
  border: 1px solid var(--mp-border, #cbd5e1);
  max-height: 290px;
  overflow-y: auto;
  z-index: 60;
}

.suggestion-empty {
  padding: 0.8rem 0.9rem;
  font-size: 0.86rem;
  color: var(--mp-muted, #475569);
  text-align: center;
}

.suggestion-empty.is-error {
  color: var(--mp-danger-ink, #991b1b);
  font-weight: 600;
}

.suggestion-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 44px;
  padding: 0.55rem 0.75rem;
  border-radius: 11px;
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.suggestion-item:hover,
.suggestion-item.is-highlighted {
  background: var(--mp-brand-tint, #fdf2fc);
}

.suggestion-pin {
  color: var(--mp-brand-ink, #6d0066);
  flex-shrink: 0;
}

.suggestion-texts {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.suggestion-label {
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--mp-fg, #0f172a);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.suggestion-sublabel {
  font-size: 0.8125rem;
  color: var(--mp-muted, #475569);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Linha alinhada (altura visual uniforme de 36px; hit area expandida para 44px via ::after) */
.map-quick-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  width: 100%;
  max-width: 520px;
  pointer-events: none;
}

.map-quick-row > * {
  pointer-events: auto;
}

.quick-count-pill {
  height: 36px;
  padding: 0 0.7rem;
  border-radius: 9999px;
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.95));
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border: 1px solid var(--mp-border, #cbd5e1);
  color: var(--mp-fg, #0f172a);
  font-size: 0.8125rem;
  line-height: 1;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  white-space: nowrap;
  box-shadow: var(--mp-shadow-sm);
}

.count-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--mp-ok-bg, #166534);
  flex-shrink: 0;
}

.count-live-dot.is-loading {
  background: var(--mp-brand, #86007d);
}

.quick-refresh-icon-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-right: -0.25rem;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--mp-muted, #475569);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.quick-refresh-icon-btn::after {
  content: '';
  position: absolute;
  inset: -10px;
}

.quick-refresh-icon-btn:hover {
  background: var(--mp-surface-subtle, #e2e8f0);
  color: var(--mp-fg, #0f172a);
}

.quick-type-select {
  position: relative;
  height: 36px;
  padding: 0 1.85rem 0 0.78rem;
  border-radius: 9999px;
  background-color: var(--mp-surface-glass, rgba(255, 255, 255, 0.95));
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.6rem center;
  background-size: 13px 13px;
  -webkit-appearance: none;
  appearance: none;
  border: 1px solid var(--mp-border, #cbd5e1);
  color: var(--mp-fg, #0f172a);
  font-family: inherit;
  font-size: 0.8125rem;
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  box-shadow: var(--mp-shadow-sm);
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.multei-page-root.is-dark .quick-type-select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23cbd5e1' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
}

.quick-type-select.is-filtered {
  background-color: var(--mp-brand-tint, #fdf2fc);
  border-color: var(--mp-brand-border, #c06cb9);
  color: var(--mp-brand-ink, #6d0066);
}

.quick-legend-btn {
  position: relative;
  height: 36px;
  padding: 0 0.78rem;
  margin-left: auto;
  border-radius: 9999px;
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.95));
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border: 1px solid var(--mp-border, #cbd5e1);
  color: var(--mp-fg, #0f172a);
  font-size: 0.8125rem;
  line-height: 1;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: var(--mp-shadow-sm);
  display: inline-flex;
  align-items: center;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.quick-legend-btn::after {
  content: '';
  position: absolute;
  inset: -4px 0;
}

.quick-legend-btn.is-active {
  background: var(--mp-brand-tint, #fdf2fc);
  border-color: var(--mp-brand-border, #c06cb9);
  color: var(--mp-brand-ink, #6d0066);
  font-weight: 700;
}

.legend-popover {
  pointer-events: auto;
  width: 100%;
  max-width: 520px;
  background: var(--mp-surface, #ffffff);
  border: 1px solid var(--mp-border, #cbd5e1);
  border-radius: 14px;
  padding: 0.7rem 0.85rem;
  box-shadow: var(--mp-shadow-md);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.legend-items-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--mp-fg, #0f172a);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.legend-swatch {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  display: inline-block;
}

.legend-swatch.is-traffic {
  background: #86007d;
}

.legend-swatch.is-urban {
  background: #854d0e;
}

.legend-swatch.is-resolved {
  background: #166534;
}

.legend-status-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.legend-status-btn {
  min-height: 38px;
  padding: 0 0.75rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-border, #cbd5e1);
  background: var(--mp-surface-alt, #f8fafc);
  color: var(--mp-fg, #0f172a);
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.legend-status-btn.is-active {
  background: var(--mp-brand, #86007d);
  border-color: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
}

/* Avisos em fluxo */
.map-status-stack {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  pointer-events: none;
}

.map-inline-alert {
  pointer-events: auto;
  width: 100%;
  max-width: 520px;
  background: var(--mp-surface, #ffffff);
  color: var(--mp-fg, #0f172a);
  border: 1px solid var(--mp-border, #cbd5e1);
  border-radius: 12px;
  padding: 0.6rem 0.85rem;
  box-shadow: var(--mp-shadow-md);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  font-size: 0.84rem;
  font-weight: 600;
}

.map-inline-alert.is-danger {
  background: var(--mp-danger-tint, #fef2f2);
  color: var(--mp-danger-ink, #991b1b);
  border-color: var(--mp-danger-border, #f87171);
}

.map-inline-alert-btn {
  min-height: 40px;
  padding: 0 0.85rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-danger-border, #f87171);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-danger-ink, #991b1b);
  font-size: 0.8125rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.map-inline-alert-close {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--mp-fg, #0f172a);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.map-status-pill {
  margin: 0;
  pointer-events: none;
  background: #0f172a;
  color: #ffffff;
  font-weight: 700;
  font-size: 0.84rem;
  padding: 0.45rem 0.95rem;
  border-radius: 9999px;
  box-shadow: var(--mp-shadow-md);
  text-align: center;
}

.gps-panel-card {
  position: relative;
  pointer-events: auto;
  width: 100%;
  max-width: 440px;
  max-height: 55dvh;
  overflow-y: auto;
  box-sizing: border-box;
  background: var(--mp-surface, #ffffff);
  color: var(--mp-fg, #0f172a);
  border-radius: 18px;
  padding: 1rem 1.1rem;
  box-shadow: var(--mp-shadow-md);
  border: 1px solid var(--mp-border, #cbd5e1);
}

.gps-panel-card :deep(.gps-denied-help) {
  padding-right: 2.25rem;
}

.gps-panel-close {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 2;
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--mp-fg, #0f172a);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.gps-panel-close:hover {
  background: var(--mp-surface-subtle, #e2e8f0);
}

.gps-panel-title {
  margin: 0 2.4rem 0.35rem 0;
  font-size: 1.02rem;
  font-weight: 800;
  line-height: 1.3;
  color: var(--mp-fg, #0f172a);
}

.gps-panel-desc {
  margin: 0 0 0.75rem;
  font-size: 0.88rem;
  line-height: 1.45;
  color: var(--mp-muted, #475569);
}

.gps-panel-error {
  margin: 0.5rem 0 0.75rem;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  background: var(--mp-danger-tint, #fef2f2);
  color: var(--mp-danger-ink, #991b1b);
  font-size: 0.85rem;
  line-height: 1.4;
}

.gps-panel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.gps-panel-btn-primary,
.gps-panel-btn-secondary {
  flex: 1 1 auto;
  min-height: 44px;
  padding: 0.55rem 0.95rem;
  border-radius: 9999px;
  font-weight: 700;
  font-size: 0.88rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  cursor: pointer;
}

.gps-panel-btn-primary {
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
  border: 1.5px solid var(--mp-brand, #86007d);
}

.gps-panel-btn-primary:disabled {
  opacity: 0.7;
  cursor: wait;
}

.gps-panel-btn-secondary {
  background: var(--mp-surface-alt, #f8fafc);
  color: var(--mp-fg, #0f172a);
  border: 1.5px solid var(--mp-border-strong, #64748b);
}

.btn-floating-refresh {
  position: relative;
  z-index: 30;
  pointer-events: auto;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  background: var(--mp-surface, #ffffff);
  color: var(--mp-brand-ink, #6d0066);
  border: 1.5px solid var(--mp-brand, #86007d);
  padding: 0 1.05rem;
  border-radius: 9999px;
  font-weight: 700;
  font-size: 0.84rem;
  box-shadow: var(--mp-shadow-md);
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.btn-floating-refresh:hover {
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
}

/* Visão em lista acessível (F10) */
.incidents-list-view {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  background: var(--mp-bg, #f1f5f9);
  padding: 174px 14px 110px;
  box-sizing: border-box;
}

.incidents-list-inner {
  max-width: 680px;
  margin: 0 auto;
}

.incidents-list-empty {
  background: var(--mp-surface, #ffffff);
  border: 1px solid var(--mp-border, #cbd5e1);
  border-radius: 16px;
  padding: 2rem 1.25rem;
  text-align: center;
  color: var(--mp-muted, #475569);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
}

.incidents-list-empty-title {
  margin: 0;
  font-weight: 800;
  font-size: 1rem;
  color: var(--mp-fg, #0f172a);
}

.incidents-list-empty-sub {
  margin: 0 0 0.5rem;
  font-size: 0.88rem;
}

.incidents-list-back-btn {
  min-height: 44px;
  padding: 0 1.25rem;
  border-radius: 9999px;
  border: none;
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
  font-weight: 700;
  cursor: pointer;
}

.incidents-list-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.incident-list-card {
  background: var(--mp-surface, #ffffff);
  border: 1px solid var(--mp-border, #cbd5e1);
  border-radius: 14px;
  padding: 0.9rem 1rem;
  box-shadow: var(--mp-shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.incident-list-badges {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.incident-list-badge {
  font-size: 0.78rem;
  font-weight: 700;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
}

.incident-list-badge.is-traffic {
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
}

.incident-list-badge.is-urban {
  background: var(--mp-urban-bg, #854d0e);
  color: var(--mp-urban-fg, #ffffff);
}

.incident-list-badge.is-resolved {
  background: var(--mp-ok-bg, #166534);
  color: var(--mp-ok-fg, #ffffff);
}

.incident-list-estab-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.76rem;
  font-weight: 700;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
}

.incident-list-estab-badge.is-notified {
  background: rgba(57, 87, 128, 0.12);
  color: #395780;
  border: 1px solid rgba(57, 87, 128, 0.3);
}

.incident-list-estab-badge.is-acted {
  background: #ecfdf5;
  color: #166534;
  border: 1px solid #86efac;
}

.incident-list-estab-badge.is-expired {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fca5a5;
}

:global(.multei-page-root.is-dark .incident-list-estab-badge.is-notified) {
  background: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
  border-color: rgba(208, 228, 255, 0.34);
}

:global(.multei-page-root.is-dark .incident-list-estab-badge.is-acted) {
  background: rgba(202, 248, 206, 0.14);
  color: #caf8ce;
  border-color: rgba(202, 248, 206, 0.34);
}

:global(.multei-page-root.is-dark .incident-list-estab-badge.is-expired) {
  background: rgba(255, 163, 163, 0.14);
  color: #ffa3a3;
  border-color: rgba(255, 163, 163, 0.34);
}

.incident-list-count {
  font-size: 0.78rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 9999px;
  background: var(--mp-surface-alt, #f8fafc);
  border: 1px solid var(--mp-border, #cbd5e1);
  color: var(--mp-muted, #475569);
}

.incident-list-address {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--mp-fg, #0f172a);
}

.incident-list-meta {
  margin: 0;
  font-size: 0.82rem;
  color: var(--mp-muted, #475569);
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.incident-list-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.25rem;
  flex-wrap: wrap;
}

.incident-list-btn-primary,
.incident-list-btn-secondary {
  min-height: 44px;
  padding: 0 0.95rem;
  border-radius: 10px;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
}

.incident-list-btn-primary {
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
  border: 1.5px solid var(--mp-brand, #86007d);
}

.incident-list-btn-secondary {
  background: var(--mp-surface-alt, #f8fafc);
  color: var(--mp-fg, #0f172a);
  border: 1px solid var(--mp-border, #cbd5e1);
}

.multei-center-loading-zone {
  position: relative;
  z-index: 20;
  flex: 1 1 auto;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem 1.5rem;
  box-sizing: border-box;
  background: var(--mp-surface-alt, #f8fafc);
  text-align: center;
}

.multei-loading-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  max-width: 420px;
}

.multei-loading-title {
  margin: 1rem 0 0.35rem;
  font-size: 1rem;
  font-weight: 600;
  color: var(--mp-fg, #0f172a);
}

.multei-loading-subtitle {
  margin: 0;
  font-size: 0.86rem;
  color: var(--mp-muted, #475569);
  line-height: 1.45;
}

.multei-center-spacer {
  flex: 1 1 auto;
  width: 100%;
  pointer-events: none;
}

/* Zona inferior: Registrar com dominância visual sobre Dúvidas? */
.bottom-action-zone {
  position: relative;
  z-index: 30;
  width: 100%;
  padding: 8px 16px calc(18px + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  transition: padding-bottom 0.22s ease;
}

.bottom-action-zone.has-consent-bar {
  padding-bottom: 10px;
}

.bottom-action-container {
  position: relative;
  z-index: 30;
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  pointer-events: auto;
}

.report-btn-wrap {
  position: relative;
  display: inline-flex;
}

.btn-floating-report {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 48px;
  padding: 0 1.55rem;
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
  font-weight: 700;
  font-size: 0.96rem;
  border-radius: 9999px;
  box-shadow: var(--mp-shadow-md);
  border: 2px solid rgba(255, 255, 255, 0.3);
  cursor: pointer;
  transition: background-color 0.18s ease, transform 0.18s ease;
}

.btn-floating-report:hover:not(.is-unavailable) {
  background: var(--mp-brand-hover, #6a0063);
  transform: translateY(-1px);
}

.btn-floating-report.is-unavailable {
  opacity: 0.65;
  cursor: not-allowed;
}

.report-outside-tooltip {
  position: absolute;
  bottom: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  white-space: nowrap;
  background: #0f172a;
  color: #ffffff;
  font-size: 0.8125rem;
  font-weight: 700;
  padding: 0.48rem 0.78rem;
  border-radius: 12px;
  box-shadow: var(--mp-shadow-md);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
}

.report-outside-action {
  background: #ffffff;
  color: #6d0066;
  border: none;
  border-radius: 9999px;
  min-height: 32px;
  padding: 0 0.7rem;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.help-menu-wrapper {
  position: relative;
  display: inline-flex;
}

.btn-floating-help {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 48px;
  padding: 0 1.15rem;
  font-weight: 700;
  font-size: 0.92rem;
  border-radius: 9999px;
  background: var(--mp-surface-glass, rgba(255, 255, 255, 0.96));
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  color: var(--mp-fg, #0f172a);
  box-shadow: var(--mp-shadow-sm);
  border: 1.5px solid var(--mp-border, #cbd5e1);
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
}

.btn-floating-help:hover,
.btn-floating-help.is-open {
  background: var(--mp-surface, #ffffff);
  color: var(--mp-brand-ink, #6d0066);
  border-color: var(--mp-brand, #86007d);
}

.help-upward-menu {
  position: absolute;
  bottom: calc(100% + 10px);
  right: 0;
  width: 268px;
  max-height: 70dvh;
  overflow-y: auto;
  background: var(--mp-surface, #ffffff);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border-radius: 16px;
  padding: 0.45rem;
  box-shadow: var(--mp-shadow-md);
  border: 1px solid var(--mp-border, #cbd5e1);
  z-index: 45;
}

.help-group-label {
  margin: 0;
  padding: 0.35rem 0.7rem 0.2rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--mp-muted, #475569);
}

.help-menu-divider {
  height: 1px;
  background: var(--mp-border-subtle, #e2e8f0);
  margin: 0.35rem 0.4rem;
}

.help-menu-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.help-menu-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  min-height: 44px;
  padding: 0.55rem 0.75rem;
  border-radius: 11px;
  border: none;
  background: transparent;
  color: var(--mp-fg, #0f172a);
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.help-menu-item:hover {
  background: var(--mp-brand-tint, #fdf2fc);
  color: var(--mp-brand-ink, #6d0066);
}

.help-menu-ext {
  margin-left: auto;
  color: var(--mp-muted, #475569);
}

.help-appearance-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.35rem;
}

.help-appearance-btn {
  flex: 1;
  min-height: 40px;
  padding: 0 0.65rem;
  border-radius: 10px;
  border: 1px solid var(--mp-border, #cbd5e1);
  background: var(--mp-surface-alt, #f8fafc);
  color: var(--mp-fg, #0f172a);
  font-size: 0.8125rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  cursor: pointer;
}

.help-font-group {
  display: inline-flex;
  gap: 0.25rem;
}

.help-font-btn {
  min-width: 40px;
  min-height: 40px;
  border-radius: 10px;
  border: 1px solid var(--mp-border, #cbd5e1);
  background: var(--mp-surface-alt, #f8fafc);
  color: var(--mp-fg, #0f172a);
  font-size: 0.8125rem;
  font-weight: 700;
  cursor: pointer;
}

.help-font-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Barra de consentimento de cookies com botões equivalentes na paleta Vale PcD (F39) */
.multei-consent-bar {
  position: relative;
  z-index: 50;
  flex-shrink: 0;
  width: 100%;
  box-sizing: border-box;
  background: var(--mp-surface, #ffffff);
  color: var(--mp-fg, #0f172a);
  border-top: 1px solid var(--mp-border, #cbd5e1);
  box-shadow: 0 -8px 26px rgba(15, 23, 42, 0.16);
  padding: 0.95rem 1.25rem calc(0.95rem + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  pointer-events: auto;
}

.multei-consent-close {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--mp-fg, #0f172a);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.multei-consent-current {
  display: block;
  margin-bottom: 0.3rem;
  color: var(--mp-brand-ink, #6d0066);
}

.multei-consent-text {
  margin: 0;
  padding-right: 1.75rem;
  font-size: 0.85rem;
  line-height: 1.48;
  color: var(--mp-muted, #475569);
  text-align: left;
}

.multei-consent-link {
  display: inline;
  background: transparent;
  border: none;
  padding: 0;
  font: inherit;
  color: var(--mp-brand-ink, #6d0066);
  text-decoration: underline;
  text-underline-offset: 2px;
  font-weight: 700;
  cursor: pointer;
}

.multei-consent-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  flex-shrink: 0;
  width: 100%;
  max-width: 400px;
}

.btn-multei-consent-essential,
.btn-multei-consent-all {
  flex: 1;
  min-height: 44px;
  padding: 0.55rem 1rem;
  border-radius: 10px;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.btn-multei-consent-essential {
  background: var(--mp-surface-alt, #f8fafc);
  border: 1.5px solid var(--mp-border-strong, #64748b);
  color: var(--mp-fg, #0f172a);
}

.btn-multei-consent-essential:hover {
  background: var(--mp-surface-hover, #e2e8f0);
}

.btn-multei-consent-all {
  background: var(--mp-brand, #86007d);
  border: 1.5px solid var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
}

.btn-multei-consent-all:hover {
  background: var(--mp-brand-hover, #6a0063);
  border-color: var(--mp-brand-hover, #6a0063);
}

/* Transições sem bounce-easing (F61) */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: opacity 0.2s ease, transform 0.2s var(--mp-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}

.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.help-menu-pop-enter-active,
.help-menu-pop-leave-active {
  transition: opacity 0.16s ease, transform 0.16s var(--mp-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
  transform-origin: bottom right;
}

.help-menu-pop-enter-from,
.help-menu-pop-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.97);
}

.multei-consent-slide-enter-active,
.multei-consent-slide-leave-active {
  transition: opacity 0.22s ease, transform 0.22s var(--mp-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}

.multei-consent-slide-enter-from,
.multei-consent-slide-leave-to {
  opacity: 0;
  transform: translateY(100%);
}

/* Modais Guia e Termos (teleportados para body) */
.what-to-report-fullscreen-modal {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  z-index: 9500;
  background: var(--mp-surface-alt, #f8fafc);
  color: var(--mp-fg, #0f172a);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.what-to-report-content {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  padding: 0 1rem 2.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  flex: 1;
}

.what-to-report-topbar {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.9rem 0;
  background: var(--mp-surface-alt, #f8fafc);
  border-bottom: 1px solid var(--mp-border-subtle, #e2e8f0);
}

.what-to-report-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.3rem 0.8rem;
  border-radius: 9999px;
  background: var(--mp-brand-tint, #fdf2fc);
  color: var(--mp-brand-ink, #6d0066);
  font-size: 0.8125rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.what-to-report-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 44px;
  padding: 0 0.95rem;
  border-radius: 9999px;
  border: 1px solid var(--mp-border, #cbd5e1);
  background: var(--mp-surface, #ffffff);
  color: var(--mp-fg, #0f172a);
  font-weight: 700;
  font-size: 0.86rem;
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background-color 0.16s ease;
}

.what-to-report-close-btn:hover {
  border-color: var(--mp-brand, #86007d);
  color: var(--mp-brand-ink, #6d0066);
  background: var(--mp-brand-tint, #fdf2fc);
}

.what-to-report-footer {
  margin-top: auto;
  padding-top: 0.75rem;
  display: flex;
  justify-content: center;
}

.what-to-report-cta {
  width: 100%;
  max-width: 360px;
  min-height: 48px;
  padding: 0.75rem 1.5rem;
  border-radius: 9999px;
  border: none;
  background: var(--mp-brand, #86007d);
  color: var(--mp-brand-fg, #ffffff);
  font-weight: 700;
  font-size: 0.95rem;
  cursor: pointer;
}

.terms-popup-backdrop {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  z-index: 9600;
  background: var(--mp-overlay, rgba(15, 23, 42, 0.62));
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.terms-popup-card {
  width: 100%;
  max-width: 720px;
  max-height: min(88dvh, 860px);
  background: var(--mp-surface-alt, #f8fafc);
  color: var(--mp-fg, #0f172a);
  border-radius: var(--mp-radius-modal, 18px);
  border: 1px solid var(--mp-border, #cbd5e1);
  box-shadow: var(--mp-shadow-md);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.terms-popup-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  flex-wrap: wrap;
  padding: 0.85rem 1.25rem;
  background: var(--mp-surface, #ffffff);
  border-bottom: 1px solid var(--mp-border-subtle, #e2e8f0);
  flex-shrink: 0;
}

.terms-popup-topbar-actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-wrap: wrap;
}

.terms-popup-page-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--mp-brand-ink, #6d0066);
  text-decoration: underline;
  text-underline-offset: 3px;
  padding: 0 0.5rem;
}

.terms-popup-scroll-body {
  flex: 1;
  overflow-y: auto;
  padding: 1.25rem;
  -webkit-overflow-scrolling: touch;
}

.terms-popup-footer {
  padding: 0.85rem 1.25rem;
  background: var(--mp-surface, #ffffff);
  border-top: 1px solid var(--mp-border-subtle, #e2e8f0);
  display: flex;
  justify-content: center;
  flex-shrink: 0;
}

.fade-modal-enter-active,
.fade-modal-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-modal-enter-from,
.fade-modal-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@media (min-width: 768px) {
  .multei-consent-bar {
    flex-direction: row;
    padding: 0.95rem 1.5rem calc(0.95rem + env(safe-area-inset-bottom, 0px));
    gap: 1.25rem;
  }
  .multei-consent-actions {
    width: auto;
  }
}

@media (max-width: 640px) {
  .top-header-bar {
    padding: 8px 10px 4px;
    gap: 0.38rem;
  }
  .btn-back-home {
    width: 44px;
    padding: 0;
  }
  .back-label,
  .gps-chip-label {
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
  .brand-logo-img {
    height: 22px;
  }
  .brand-logo-pill {
    padding: 0 0.58rem;
  }
  .gps-chip.is-gps {
    width: 40px;
    min-height: 40px;
    padding: 0;
    justify-content: center;
  }
  .gps-chip.is-gps-off {
    min-height: 40px;
    padding: 0 0.62rem;
    font-size: 0.78rem;
  }
  .view-mode-btn {
    min-height: 36px;
    padding: 0 0.58rem;
    font-size: 0.78rem;
  }
  .bottom-action-zone {
    padding: 8px 12px calc(14px + env(safe-area-inset-bottom, 0px));
  }
  .bottom-action-container {
    width: 100%;
    max-width: 390px;
    display: flex;
    justify-content: center;
    gap: 0.55rem;
  }
  .report-btn-wrap {
    flex: 1.45;
  }
  .report-btn-wrap .btn-floating-report {
    width: 100%;
  }
  .help-menu-wrapper {
    flex: 0.95;
  }
  .help-menu-wrapper .btn-floating-help {
    width: 100%;
  }
  .terms-popup-backdrop {
    padding: 0.5rem;
  }
  .terms-popup-card {
    max-height: 92dvh;
  }
  .terms-popup-topbar,
  .terms-popup-scroll-body,
  .terms-popup-footer {
    padding: 0.85rem 1rem;
  }
  .incidents-list-view {
    padding-top: 162px;
  }
}

/* Modo lista: topo e rodapé sólidos em fluxo flex (impede sobreposição e cliques vazados) */
.multei-page-root.is-list-mode .top-header-bar {
  order: 1;
  flex: 0 0 auto;
  background: var(--mp-surface, #ffffff);
  border-bottom: 1px solid var(--mp-border, #cbd5e1);
  box-shadow: var(--mp-shadow-sm);
  padding-bottom: 10px;
  pointer-events: auto;
}

.multei-page-root.is-list-mode .multei-center-spacer {
  display: none;
}

.multei-page-root.is-list-mode .fullscreen-map-container {
  order: 2;
  position: relative;
  inset: auto;
  flex: 1 1 auto;
  min-height: 0;
  height: auto;
  width: 100%;
  overflow: hidden;
}

.multei-page-root.is-list-mode .incidents-list-view {
  padding: 12px 14px 20px;
}

.multei-page-root.is-list-mode .bottom-action-zone {
  order: 3;
  flex: 0 0 auto;
  background: var(--mp-surface, #ffffff);
  border-top: 1px solid var(--mp-border, #cbd5e1);
  padding-top: 10px;
  pointer-events: auto;
}

.multei-page-root.is-list-mode .multei-consent-bar {
  order: 4;
}

/* PWA instalado (standalone / minimal-ui): oculta Voltar e respeita notch */
.multei-page-root.is-standalone .btn-back-home {
  display: none;
}

.multei-page-root.is-standalone .top-header-bar {
  padding-top: calc(10px + env(safe-area-inset-top, 0px));
}

@media (display-mode: standalone), (display-mode: minimal-ui) {
  .btn-back-home {
    display: none;
  }
  .top-header-bar {
    padding-top: calc(10px + env(safe-area-inset-top, 0px));
  }
}

@media (prefers-reduced-motion: reduce) {
  .search-spinner,
  .fade-slide-enter-active,
  .fade-slide-leave-active,
  .help-menu-pop-enter-active,
  .help-menu-pop-leave-active,
  .multei-consent-slide-enter-active,
  .multei-consent-slide-leave-active,
  .fade-modal-enter-active,
  .fade-modal-leave-active {
    animation: none;
    transition: none;
  }
}
</style>
