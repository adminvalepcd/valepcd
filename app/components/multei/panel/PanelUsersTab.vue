<template>
  <section
    v-show="active"
    ref="rootRef"
    class="users-management-section"
    :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    aria-labelledby="users-heading"
  >
    <!-- ABA (EXCLUSIVA ADMIN): USUÁRIOS -->
    <header class="panel-header">
      <div>
        <h2 id="users-heading" class="panel-main-title">Gestão de usuários</h2>
        <p class="panel-main-subtitle">
          Cadastre pessoas da <strong>administração (Vale PcD)</strong>, das <strong>parcerias municipais</strong> e de <strong>estabelecimentos parceiros</strong>, envie convites de acesso e gerencie permissões, ativação, edição e exclusão.
        </p>
      </div>

      <div class="users-header-actions">
        <button
          type="button"
          class="btn-new-user"
          @click="requestStartCreateUser"
        >
          <PanelIcon name="user-plus" :size="16" />
          <span>Incluir usuário</span>
        </button>

        <button
          type="button"
          class="btn-refresh-list"
          :disabled="isLoadingUsers"
          @click="loadPanelUsers"
        >
          <PanelIcon name="refresh" :size="15" />
          <span>{{ isLoadingUsers ? 'Atualizando...' : 'Atualizar' }}</span>
        </button>
      </div>
    </header>

    <!-- Banner de erro de carregamento -->
    <div v-if="usersLoadError" class="panel-load-error-banner" role="alert">
      <div class="panel-load-error-copy">
        <PanelIcon name="alert-triangle" :size="20" />
        <div>
          <strong>Erro ao carregar usuários</strong>
          <p>{{ usersLoadError }}</p>
        </div>
      </div>
      <button type="button" class="btn-retry-load" :disabled="isLoadingUsers" @click="loadPanelUsers">
        <PanelIcon name="refresh" :size="15" />
        <span>Tentar novamente</span>
      </button>
    </div>

    <!-- Skeleton no carregamento inicial (F63) -->
    <div
      v-if="isLoadingUsers && panelUsers.length === 0"
      class="panel-skeleton-layout"
      role="status"
      aria-label="Carregando lista de usuários"
    >
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-tabs"></div>
        <div class="panel-skeleton-line is-item"></div>
        <div class="panel-skeleton-line is-item"></div>
        <div class="panel-skeleton-line is-item"></div>
      </div>
      <div class="panel-skeleton-card">
        <div class="panel-skeleton-line is-title"></div>
        <div class="panel-skeleton-line"></div>
        <div class="panel-skeleton-line"></div>
        <div class="panel-skeleton-line"></div>
      </div>
    </div>

    <div
      v-else
      class="master-detail-grid users-grid"
      :class="{ 'is-mobile-detail-open': isMobile && mobileDetailOpen }"
    >
      <!-- COLUNA ESQUERDA: Lista de Usuários + Busca e Filtros (F17) -->
      <aside class="master-column users-list-column" aria-labelledby="painel-users-list-title">
        <div class="users-list-header">
          <h3 id="painel-users-list-title" class="users-list-title">Usuários cadastrados</h3>
          <span class="tab-counter">
            {{ filteredUsers.length }}<template v-if="hasActiveUserFilters">/{{ panelUsers.length }}</template>
            <span class="sr-only"> usuários</span>
          </span>
        </div>

        <div class="users-filter-bar" role="region" aria-label="Filtrar usuários">
          <div class="form-field">
            <label for="filter-users-search" class="field-label">Buscar usuário</label>
            <div class="bairro-search-wrap">
              <input
                id="filter-users-search"
                ref="searchInputRef"
                v-model="userSearchQuery"
                type="search"
                placeholder="Nome, e-mail ou cidade"
                class="field-input filter-input-with-clear"
              />
              <button
                v-if="userSearchQuery"
                type="button"
                class="btn-inline-clear"
                aria-label="Limpar busca de usuários"
                @click="userSearchQuery = ''"
              >
                <PanelIcon name="close" :size="15" />
              </button>
            </div>
          </div>

          <div class="users-filter-row">
            <div class="form-field">
              <label for="filter-users-role" class="field-label">Perfil</label>
              <select id="filter-users-role" v-model="userFilterRole" class="field-input filter-select">
                <option value="">Todos</option>
                <option value="admin">Administração</option>
                <option value="parceria">Parceria municipal</option>
                <option value="parceria_estabelecimento">Estabelecimento</option>
              </select>
            </div>
            <div class="form-field">
              <label for="filter-users-status" class="field-label">Status</label>
              <select id="filter-users-status" v-model="userFilterStatus" class="field-input filter-select">
                <option value="">Todos</option>
                <option value="ativo">Ativos</option>
                <option value="inativo">Inativos</option>
              </select>
            </div>
          </div>

          <button
            v-if="hasActiveUserFilters"
            type="button"
            class="btn-clear-all-filters users-clear-filters-btn"
            @click="clearUserFilters"
          >
            <PanelIcon name="close" :size="14" />
            <span>Limpar filtros</span>
          </button>
        </div>

        <div v-if="filteredUsers.length === 0" class="list-empty-state">
          <span class="empty-icon" aria-hidden="true">
            <PanelIcon :name="hasActiveUserFilters ? 'search' : 'users'" :size="22" />
          </span>
          <p class="empty-title">
            {{ hasActiveUserFilters ? 'Nenhum usuário corresponde aos filtros' : 'Nenhum usuário encontrado' }}
          </p>
          <p class="empty-desc">
            {{ hasActiveUserFilters ? 'Altere ou limpe os filtros acima para listar todos os cadastros.' : 'Use o formulário ao lado para incluir o primeiro usuário.' }}
          </p>
        </div>

        <ul v-else class="report-list users-list">
          <li
            v-for="u in filteredUsers"
            :key="u.id"
            class="report-list-item"
          >
            <!-- F77: cartão sem @click em div; botão principal usa pseudo-elemento ::after -->
            <article
              class="user-item-card"
              :class="{
                'is-selected': editingUserId === u.id,
                'is-inactive': !u.ativo
              }"
            >
              <div class="report-item-top">
                <div class="user-role-group">
                  <span
                    class="natureza-pill"
                    :class="
                      u.role === 'admin'
                        ? 'pill-role-admin'
                        : u.role === 'parceria_estabelecimento'
                          ? 'pill-role-estabelecimento'
                          : 'pill-role-parceria'
                    "
                  >
                    <PanelIcon
                      :name="
                        u.role === 'admin'
                          ? 'shield'
                          : u.role === 'parceria_estabelecimento'
                            ? 'store'
                            : 'building'
                      "
                      :size="12"
                    />
                    {{
                      u.role === 'admin'
                        ? 'Administração'
                        : u.role === 'parceria_estabelecimento'
                          ? 'Estabelecimento'
                          : 'Parceria municipal'
                    }}
                  </span>
                  <span v-if="isOwnUser(u)" class="user-self-pill">Você</span>
                </div>

                <span
                  class="user-status-pill"
                  :class="u.ativo ? 'status-pill-active' : 'status-pill-inactive'"
                >
                  <PanelIcon :name="u.ativo ? 'check-circle' : 'ban'" :size="12" />
                  {{ u.ativo ? 'Ativo' : 'Inativo' }}
                </span>
              </div>

              <button
                type="button"
                class="user-card-primary-btn"
                :aria-current="editingUserId === u.id ? 'true' : undefined"
                :data-user-id="u.id"
                @click="requestSelectUser(u, { openDetail: true })"
              >
                {{ getUserDisplayName(u) }}
              </button>

              <div class="user-card-email">
                {{ u.email || 'E-mail não informado' }}
              </div>

              <div class="user-card-city">
                <PanelIcon :name="u.role === 'parceria_estabelecimento' ? 'store' : 'map-pin'" :size="13" />
                <span>
                  <template v-if="u.role === 'parceria_estabelecimento'">
                    {{ u.estabelecimentoNome || 'Estabelecimento não vinculado' }}
                    <template v-if="u.cidade"> · {{ [u.cidade, u.estado].filter(Boolean).join('/') }}</template>
                  </template>
                  <template v-else>
                    {{
                      [u.cidade, u.estado].filter(Boolean).join(' / ') ||
                        (u.role === 'admin' ? 'Todas as cidades (administração)' : 'Cidade/UF não definida')
                    }}
                  </template>
                </span>
              </div>

              <div class="user-card-quick-actions">
                <button
                  type="button"
                  class="btn-user-quick"
                  @click="requestSelectUser(u, { openDetail: true })"
                >
                  <PanelIcon name="edit" :size="13" />
                  <span>Editar<span class="sr-only"> {{ getUserDisplayName(u) }}</span></span>
                </button>

                <button
                  type="button"
                  class="btn-user-quick"
                  :disabled="isSavingUser || (isOwnUser(u) && u.ativo)"
                  :title="isOwnUser(u) && u.ativo ? 'Você não pode desativar sua própria conta.' : undefined"
                  @click="requestToggleUserActive(u, $event)"
                >
                  <PanelIcon name="power" :size="13" />
                  <span>{{ u.ativo ? 'Desativar' : 'Ativar' }}<span class="sr-only"> {{ getUserDisplayName(u) }}</span></span>
                </button>

                <button
                  type="button"
                  class="btn-user-quick btn-user-quick-danger"
                  :disabled="isSavingUser || isOwnUser(u)"
                  :title="isOwnUser(u) ? 'Você não pode excluir sua própria conta.' : undefined"
                  @click="promptDeleteUser(u, $event)"
                >
                  <PanelIcon name="trash" :size="13" />
                  <span>Excluir<span class="sr-only"> {{ getUserDisplayName(u) }}</span></span>
                </button>
              </div>
            </article>
          </li>
        </ul>
      </aside>

      <!-- COLUNA DIREITA: Formulário de Inclusão / Edição -->
      <section class="detail-column" aria-labelledby="painel-user-form-title">
        <button
          type="button"
          class="btn-mobile-back-list"
          @click="backToList"
        >
          <PanelIcon name="arrow-left" :size="16" />
          <span>Voltar à lista</span>
        </button>

        <!-- F48: sem padding duplicado (herda o padding de .detail-column) -->
        <div class="detail-card user-form-card">
          <div class="user-form-header">
            <div class="user-form-title-wrap">
              <h3 id="painel-user-form-title" ref="formHeadingRef" tabindex="-1" class="user-form-title">
                <PanelIcon :name="userFormMode === 'create' ? 'user-plus' : 'edit'" :size="18" />
                <span v-if="userFormMode === 'create'">Incluir novo usuário</span>
                <span v-else>Editar usuário: {{ `${userForm.nome} ${userForm.sobrenome}`.trim() || 'Sem nome' }}</span>
              </h3>
              <span v-if="isEditingOwnAccount" class="user-self-pill">Sua conta</span>
            </div>

            <button
              v-if="userFormMode === 'edit'"
              type="button"
              class="btn-cancel-edit"
              @click="requestStartCreateUser"
            >
              <PanelIcon name="user-plus" :size="15" />
              <span>Incluir outro usuário</span>
            </button>
          </div>

          <!-- Confirmação de descarte de alterações não salvas (F47) -->
          <div
            v-if="pendingNavigationAction"
            ref="discardConfirmRef"
            class="inline-warn-confirm"
            role="group"
            aria-labelledby="discard-user-confirm-title"
            @keydown.esc.prevent="cancelPendingNavigation"
          >
            <p id="discard-user-confirm-title" class="delete-confirm-text">
              <PanelIcon name="alert-triangle" :size="16" />
              <span>Existem alterações não salvas no formulário atual. Deseja descartá-las?</span>
            </p>
            <div class="delete-confirm-actions">
              <button
                ref="discardCancelBtnRef"
                type="button"
                class="btn-cancel-delete"
                @click="cancelPendingNavigation"
              >
                Cancelar
              </button>
              <button
                type="button"
                class="btn-confirm-warn"
                @click="confirmPendingNavigation"
              >
                Descartar alterações
              </button>
            </div>
          </div>

          <form class="user-crud-form" novalidate @submit.prevent="handleSaveUser">
            <div class="user-form-grid">
              <!-- Perfil de acesso -->
              <div class="form-field">
                <label for="user-role" class="field-label">Perfil de acesso *</label>
                <select
                  id="user-role"
                  v-model="userForm.role"
                  class="field-input"
                  aria-describedby="user-role-hint"
                  :disabled="isSavingUser"
                >
                  <option value="parceria">Parceria municipal</option>
                  <option value="parceria_estabelecimento">Parceria de estabelecimento</option>
                  <option value="admin">Administração (Vale PcD)</option>
                </select>
                <p id="user-role-hint" class="field-helper-text">
                  <template v-if="userForm.role === 'admin'">
                    Acesso total: todas as cidades, moderação de reportes, estabelecimentos, resoluções, gestão de usuários e Instagram oficial (@pcdvale).
                  </template>
                  <template v-else-if="userForm.role === 'parceria_estabelecimento'">
                    Acesso exclusivo ao painel do estabelecimento vinculado: alertas ao vivo dentro do perímetro e registro de atuação no mesmo dia.
                  </template>
                  <template v-else>
                    Acesso restrito à cidade/UF informada abaixo: acompanhamento de ocorrências, envio de comprovações e análise de resoluções locais.
                  </template>
                </p>
              </div>

              <!-- Estabelecimento parceiro vinculado (somente para parceria_estabelecimento) -->
              <div v-if="userForm.role === 'parceria_estabelecimento'" class="form-field user-estab-field">
                <label for="user-estabelecimento" class="field-label">Estabelecimento parceiro *</label>
                <select
                  id="user-estabelecimento"
                  ref="estabSelectRef"
                  v-model="userForm.estabelecimentoId"
                  class="field-input"
                  required
                  :aria-invalid="fieldErrors.estabelecimentoId ? 'true' : undefined"
                  :disabled="isSavingUser || isLoadingEstablishments"
                  @change="handleUserEstablishmentChange"
                >
                  <option value="">
                    {{
                      isLoadingEstablishments
                        ? 'Carregando estabelecimentos...'
                        : availableEstablishments.length === 0
                          ? 'Nenhum estabelecimento cadastrado ainda'
                          : 'Selecione o estabelecimento'
                    }}
                  </option>
                  <option
                    v-for="est in availableEstablishments"
                    :key="est.id"
                    :value="est.id"
                  >
                    {{ est.nome }} ({{ est.cidade }}/{{ est.estado }}{{ est.ativo ? '' : ' · inativo' }})
                  </option>
                </select>
                <p v-if="fieldErrors.estabelecimentoId" class="field-inline-error" role="alert">
                  {{ fieldErrors.estabelecimentoId }}
                </p>
              </div>

              <!-- Status Ativo / Desativado (F10: bloqueia auto-desativação) -->
              <div class="form-field">
                <label for="user-status" class="field-label">Status da conta *</label>
                <select
                  id="user-status"
                  v-model="userForm.ativo"
                  class="field-input"
                  :aria-describedby="isEditingOwnAccount ? 'user-self-status-hint' : undefined"
                  :disabled="isSavingUser || isEditingOwnAccount"
                >
                  <option :value="true">Ativo (pode acessar o painel)</option>
                  <option :value="false">Desativado (acesso bloqueado)</option>
                </select>
                <p v-if="isEditingOwnAccount" id="user-self-status-hint" class="field-helper-text">
                  Por segurança, você não pode desativar ou excluir sua própria conta.
                </p>
              </div>

              <!-- Nome -->
              <div class="form-field">
                <label for="user-nome" class="field-label">Nome *</label>
                <input
                  id="user-nome"
                  ref="nomeInputRef"
                  v-model="userForm.nome"
                  type="text"
                  required
                  autocomplete="off"
                  placeholder="Ex.: Maria"
                  class="field-input"
                  :aria-invalid="fieldErrors.nome ? 'true' : undefined"
                  :aria-describedby="fieldErrors.nome ? 'user-nome-error' : undefined"
                  :disabled="isSavingUser"
                  @input="fieldErrors.nome = ''"
                />
                <p v-if="fieldErrors.nome" id="user-nome-error" class="field-inline-error" role="alert">
                  {{ fieldErrors.nome }}
                </p>
              </div>

              <!-- Sobrenome -->
              <div class="form-field">
                <label for="user-sobrenome" class="field-label">Sobrenome *</label>
                <input
                  id="user-sobrenome"
                  ref="sobrenomeInputRef"
                  v-model="userForm.sobrenome"
                  type="text"
                  required
                  autocomplete="off"
                  placeholder="Ex.: Souza"
                  class="field-input"
                  :aria-invalid="fieldErrors.sobrenome ? 'true' : undefined"
                  :aria-describedby="fieldErrors.sobrenome ? 'user-sobrenome-error' : undefined"
                  :disabled="isSavingUser"
                  @input="fieldErrors.sobrenome = ''"
                />
                <p v-if="fieldErrors.sobrenome" id="user-sobrenome-error" class="field-inline-error" role="alert">
                  {{ fieldErrors.sobrenome }}
                </p>
              </div>

              <!-- E-mail -->
              <div class="form-field">
                <label for="user-email" class="field-label">E-mail de acesso *</label>
                <input
                  id="user-email"
                  ref="emailInputRef"
                  v-model="userForm.email"
                  type="email"
                  required
                  autocomplete="off"
                  placeholder="nome@orgao.gov.br"
                  class="field-input"
                  :aria-invalid="fieldErrors.email ? 'true' : undefined"
                  :aria-describedby="emailDescribedBy"
                  :disabled="isSavingUser"
                  @input="fieldErrors.email = ''"
                />
                <p v-if="fieldErrors.email" id="user-email-error" class="field-inline-error" role="alert">
                  {{ fieldErrors.email }}
                </p>
              </div>

              <!-- Convite (criar) ou Redefinição de senha com confirmação inline (editar) -->
              <div v-if="userFormMode === 'create'" class="form-field">
                <span class="field-label">Senha</span>
                <p id="user-invite-hint" class="user-invite-hint">
                  <PanelIcon name="mail" :size="15" />
                  <span>Não é preciso definir senha. A pessoa receberá um e-mail de convite para criar a própria senha no primeiro acesso.</span>
                </p>
              </div>

              <div v-else class="form-field">
                <span id="user-password-label" class="field-label">Senha</span>
                <div
                  v-if="isConfirmingPasswordReset"
                  class="inline-reset-confirm"
                  role="group"
                  aria-labelledby="reset-pass-confirm-text"
                  @keydown.esc.prevent="cancelPasswordReset"
                >
                  <p id="reset-pass-confirm-text" class="inline-reset-text">
                    Enviar e-mail de redefinição de senha para <strong>{{ userForm.email }}</strong>?
                  </p>
                  <div class="delete-confirm-actions">
                    <button
                      ref="resetCancelBtnRef"
                      type="button"
                      class="btn-cancel-delete"
                      :disabled="isSavingUser"
                      @click="cancelPasswordReset"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      class="btn-confirm-accent"
                      :disabled="isSavingUser"
                      @click="confirmSendPasswordReset"
                    >
                      Enviar e-mail
                    </button>
                  </div>
                </div>
                <button
                  v-else
                  ref="resetTriggerBtnRef"
                  type="button"
                  class="btn-password-reset-mail"
                  aria-describedby="user-password-label"
                  :disabled="isSavingUser || !userForm.email.trim()"
                  @click="promptPasswordReset"
                >
                  <PanelIcon name="key" :size="15" />
                  <span>Enviar e-mail de redefinição de senha</span>
                </button>
              </div>

              <!-- Estado (UF) — obrigatório somente para parceria (F47) -->
              <div class="form-field">
                <label for="user-estado" class="field-label">
                  Estado (UF) <template v-if="isLocationRequired">*</template>
                  <span v-else class="label-optional">(opcional)</span>
                </label>
                <select
                  id="user-estado"
                  ref="estadoSelectRef"
                  v-model="userForm.estado"
                  class="field-input"
                  :required="isLocationRequired"
                  :aria-invalid="fieldErrors.estado ? 'true' : undefined"
                  :aria-describedby="fieldErrors.estado ? 'user-estado-error' : undefined"
                  :disabled="isSavingUser"
                  @change="handleUserFormEstadoChange"
                >
                  <option value="">{{ isLocationRequired ? 'Selecione a UF' : 'Sem estado fixo' }}</option>
                  <option v-for="uf in BRAZIL_STATES" :key="uf" :value="uf">
                    {{ uf }}
                  </option>
                </select>
                <p v-if="fieldErrors.estado" id="user-estado-error" class="field-inline-error" role="alert">
                  {{ fieldErrors.estado }}
                </p>
              </div>

              <!-- Cidade (IBGE, limpa ao trocar UF e obrigatória somente para parceria — F47) -->
              <div class="form-field">
                <label for="user-cidade" class="field-label">
                  Cidade <template v-if="isLocationRequired">*</template>
                  <span v-else class="label-optional">(opcional)</span>
                </label>
                <MulteiCitySearchField
                  v-model="userForm.cidade"
                  :uf="userForm.estado"
                  input-id="user-cidade"
                  placeholder="Digite para buscar a cidade..."
                  :disabled="isSavingUser"
                  :allow-clear="true"
                  :required="isLocationRequired"
                />
                <p v-if="fieldErrors.cidade" id="user-cidade-error" class="field-inline-error" role="alert">
                  {{ fieldErrors.cidade }}
                </p>
              </div>
            </div>

            <p v-if="userFeedbackError" class="login-error-alert" role="alert">
              {{ userFeedbackError }}
            </p>

            <!-- F26: alerta âmbar de aviso quando o convite por e-mail não foi enviado -->
            <div
              v-if="userFeedbackMessage"
              :class="userFeedbackTone === 'warning' ? 'user-warning-alert' : 'user-success-alert'"
              role="status"
            >
              <p class="user-feedback-text">
                <PanelIcon :name="userFeedbackTone === 'warning' ? 'alert-triangle' : 'check-circle'" :size="16" />
                <span>{{ userFeedbackMessage }}</span>
              </p>
              <button
                v-if="inviteResendEmail"
                type="button"
                class="btn-resend-invite"
                :disabled="isSavingUser"
                @click="handleResendInvite"
              >
                <PanelIcon name="mail" :size="14" />
                <span>Reenviar convite</span>
              </button>
            </div>

            <!-- F10: confirmação inline para rebaixamento da própria conta admin -->
            <div
              v-if="isConfirmingSelfDemotion"
              ref="selfDemoteBannerRef"
              class="inline-warn-confirm"
              role="group"
              aria-labelledby="self-demote-confirm-title"
              @keydown.esc.prevent="cancelSelfDemotion"
            >
              <p id="self-demote-confirm-title" class="delete-confirm-text">
                <PanelIcon name="shield-alert" :size="17" />
                <span>
                  Você está alterando o perfil da <strong>sua própria conta</strong> de Administração para Parceria municipal. Ao confirmar, você perderá imediatamente o acesso às abas <strong>Ocorrências reportadas</strong>, <strong>Usuários</strong> e <strong>Instagram (@pcdvale)</strong>.
                </span>
              </p>
              <div class="delete-confirm-actions">
                <button
                  ref="selfDemoteCancelBtnRef"
                  type="button"
                  class="btn-cancel-delete"
                  :disabled="isSavingUser"
                  @click="cancelSelfDemotion"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  class="btn-confirm-delete"
                  :disabled="isSavingUser"
                  @click="executeSaveUser"
                >
                  {{ isSavingUser ? 'Salvando...' : 'Confirmar alteração de perfil' }}
                </button>
              </div>
            </div>

            <!-- F10 & F29: confirmação inline para desativação de usuário ([Cancelar] à esquerda) -->
            <div
              v-if="userPendingDeactivate"
              ref="deactivateBannerRef"
              class="inline-warn-confirm"
              role="group"
              aria-labelledby="deactivate-user-confirm-title"
              @keydown.esc.prevent="cancelDeactivateUser"
            >
              <p id="deactivate-user-confirm-title" class="delete-confirm-text">
                <PanelIcon name="power" :size="16" />
                <span>
                  Deseja desativar o acesso de <strong>{{ getUserDisplayName(userPendingDeactivate) }}</strong> ({{ userPendingDeactivate.email }})? A pessoa não conseguirá entrar no painel até ser reativada.
                </span>
              </p>
              <div class="delete-confirm-actions">
                <button
                  ref="deactivateCancelBtnRef"
                  type="button"
                  class="btn-cancel-delete"
                  :disabled="isSavingUser"
                  @click="cancelDeactivateUser"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  class="btn-confirm-warn"
                  :disabled="isSavingUser"
                  @click="confirmDeactivateUser"
                >
                  {{ isSavingUser ? 'Desativando...' : 'Confirmar desativação' }}
                </button>
              </div>
            </div>

            <!-- F9 & F29: role="group", Esc, foco em Cancelar (esquerda), retorno do foco -->
            <div
              v-if="userPendingDelete"
              ref="deleteBannerRef"
              class="delete-confirm-banner"
              role="group"
              aria-labelledby="delete-user-confirm-title"
              @keydown.esc.prevent="cancelDeleteUser"
            >
              <p id="delete-user-confirm-title" class="delete-confirm-text">
                <PanelIcon name="alert-triangle" :size="17" />
                <span>
                  Confirma a exclusão do acesso de <strong>{{ getUserDisplayName(userPendingDelete) }}</strong> ({{ userPendingDelete.email }})? A pessoa deixará de acessar o painel.
                </span>
              </p>
              <div class="delete-confirm-actions">
                <button
                  ref="deleteCancelBtnRef"
                  type="button"
                  class="btn-cancel-delete"
                  :disabled="isSavingUser"
                  @click="cancelDeleteUser"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  class="btn-confirm-delete"
                  :disabled="isSavingUser"
                  @click="confirmDeleteUser"
                >
                  <PanelIcon v-if="!isSavingUser" name="trash" :size="14" />
                  <span>{{ isSavingUser ? 'Excluindo...' : 'Confirmar exclusão' }}</span>
                </button>
              </div>
            </div>

            <div class="user-form-actions">
              <button
                type="submit"
                class="btn-login-submit btn-save-user"
                :disabled="isSavingUser"
              >
                <template v-if="isSavingUser">
                  <span>Salvando...</span>
                </template>
                <template v-else-if="userFormMode === 'create'">
                  <PanelIcon name="mail" :size="16" />
                  <span>Criar usuário e enviar convite</span>
                </template>
                <template v-else>
                  <PanelIcon name="save" :size="16" />
                  <span>Salvar alterações</span>
                </template>
              </button>

              <template v-if="userFormMode === 'edit' && selectedManagedUser">
                <button
                  type="button"
                  class="btn-toggle-active-main"
                  :disabled="isSavingUser || (isOwnUser(selectedManagedUser) && selectedManagedUser.ativo)"
                  @click="requestToggleUserActive(selectedManagedUser, $event)"
                >
                  <PanelIcon name="power" :size="15" />
                  <span>{{ selectedManagedUser.ativo ? 'Desativar usuário' : 'Ativar usuário' }}</span>
                </button>

                <button
                  type="button"
                  class="btn-delete-user-main"
                  :disabled="isSavingUser || isOwnUser(selectedManagedUser)"
                  @click="promptDeleteUser(selectedManagedUser, $event)"
                >
                  <PanelIcon name="trash" :size="15" />
                  <span>Excluir usuário</span>
                </button>
              </template>
            </div>
          </form>
        </div>
      </section>
    </div>

    <!-- F30 & F48: manutenção técnica recolhível em <details> com beforeunload durante execução -->
    <details
      v-if="isAdminRole"
      class="maintenance-card"
      :open="backfillState !== 'idle'"
      :aria-busy="backfillState === 'running' ? 'true' : 'false'"
    >
      <summary class="maintenance-summary">
        <span class="maintenance-summary-label">
          <PanelIcon name="wrench" :size="16" />
          <span>Manutenção técnica · Otimizar consultas por cidade</span>
        </span>
        <PanelIcon name="chevron-down" :size="16" class="maintenance-chevron" />
      </summary>

      <div class="maintenance-body">
        <p class="maintenance-desc">
          Prepara os registros antigos para que a lista de ocorrências de cada cidade carregue mais rápido. Basta fazer uma vez; repetir não causa problemas. Pode levar alguns minutos.
        </p>

        <div v-if="backfillState === 'idle' || backfillState === 'done' || backfillState === 'error'" class="maintenance-actions">
          <button
            ref="backfillStartRef"
            type="button"
            class="btn-maintenance"
            @click="askBackfillConfirmation"
          >
            <PanelIcon name="wrench" :size="15" />
            <span>{{ backfillState === 'done' ? 'Executar novamente' : 'Otimizar consultas por cidade' }}</span>
          </button>
        </div>

        <div
          v-else-if="backfillState === 'confirm'"
          class="maintenance-confirm"
          role="group"
          aria-labelledby="painel-maintenance-confirm-text"
          @keydown.esc.prevent="cancelBackfill"
        >
          <p id="painel-maintenance-confirm-text" class="maintenance-confirm-text">
            Deseja iniciar agora? Mantenha esta aba aberta até o fim do processo.
          </p>
          <div class="maintenance-actions">
            <button
              ref="backfillCancelRef"
              type="button"
              class="btn-cancel-delete"
              @click="cancelBackfill"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="btn-maintenance"
              @click="runBackfill"
            >
              Sim, iniciar
            </button>
          </div>
        </div>

        <div v-if="backfillState === 'running'" class="maintenance-progress" role="status">
          <progress class="maintenance-progress-bar" aria-label="Otimização em andamento"></progress>
          <p class="maintenance-progress-text tabular-nums">
            <template v-if="backfillProgress">
              Verificando {{ getBackfillCollectionLabel(backfillProgress.collection) }}: {{ formatCount(backfillProgress.scanned) }} registros verificados, {{ formatCount(backfillProgress.updated) }} atualizados.
            </template>
            <template v-else>Iniciando...</template>
          </p>
        </div>

        <p v-if="backfillState === 'done' && backfillResult" class="user-success-alert maintenance-result tabular-nums" role="status">
          Concluído: {{ formatCount(backfillResult.scanned) }} registros verificados e {{ formatCount(backfillResult.updated) }} atualizados.
        </p>

        <p v-if="backfillState === 'error' && backfillError" class="login-error-alert maintenance-result" role="alert">
          {{ backfillError }}
        </p>
      </div>
    </details>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { BRAZIL_STATES } from '~/services/ibgeService';
import {
  refreshCurrentMulteiPanelProfile,
  fetchPanelUsersFromFirebase,
  createPanelUserInFirebase,
  updatePanelUserInFirebase,
  togglePanelUserActiveInFirebase,
  deletePanelUserFromFirebase,
  sendPanelUserPasswordReset,
  fetchEstablishmentsFromFirebase,
  backfillCityKeys,
  type CityKeysBackfillProgress,
  type MulteiPanelUserProfile,
  type MulteiPanelManagedUser,
  type PartnerEstablishment
} from '~/services/firebaseService';
import {
  useMulteiPanelShared,
  normalizePanelSearch
} from '~/composables/useMulteiPanelShared';
import PanelIcon from './PanelIcon.vue';

const props = defineProps<{
  active: boolean;
  afterOwnProfileRefresh: (profile: MulteiPanelUserProfile) => Promise<void>;
}>();

const emit = defineEmits<{
  (e: 'users-count', count: number): void;
}>();

const { userProfile, isAdminRole, announceSr, registerDirtyChecker } = useMulteiPanelShared();

const MOBILE_QUERY = '(max-width: 960px)';

// Refs de DOM e foco
const rootRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const formHeadingRef = ref<HTMLElement | null>(null);
const nomeInputRef = ref<HTMLInputElement | null>(null);
const sobrenomeInputRef = ref<HTMLInputElement | null>(null);
const emailInputRef = ref<HTMLInputElement | null>(null);
const estadoSelectRef = ref<HTMLSelectElement | null>(null);
const estabSelectRef = ref<HTMLSelectElement | null>(null);
const deleteBannerRef = ref<HTMLElement | null>(null);
const deleteCancelBtnRef = ref<HTMLButtonElement | null>(null);
const deactivateBannerRef = ref<HTMLElement | null>(null);
const deactivateCancelBtnRef = ref<HTMLButtonElement | null>(null);
const selfDemoteBannerRef = ref<HTMLElement | null>(null);
const selfDemoteCancelBtnRef = ref<HTMLButtonElement | null>(null);
const resetCancelBtnRef = ref<HTMLButtonElement | null>(null);
const resetTriggerBtnRef = ref<HTMLButtonElement | null>(null);
const discardConfirmRef = ref<HTMLElement | null>(null);
const discardCancelBtnRef = ref<HTMLButtonElement | null>(null);

let deleteReturnFocusEl: HTMLElement | null = null;
let deactivateReturnFocusEl: HTMLElement | null = null;

// Mobile master-detail (F17)
const isMobile = ref(false);
const mobileDetailOpen = ref(false);
let mobileMql: MediaQueryList | null = null;

const handleMobileChange = (event: MediaQueryListEvent | MediaQueryList) => {
  isMobile.value = event.matches;
  if (!event.matches) mobileDetailOpen.value = false;
};

const openMobileDetail = async () => {
  if (!isMobile.value) return;
  mobileDetailOpen.value = true;
  await nextTick();
  formHeadingRef.value?.scrollIntoView({ block: 'start' });
  formHeadingRef.value?.focus();
};

const backToList = async () => {
  const targetId = editingUserId.value || '';
  mobileDetailOpen.value = false;
  await nextTick();
  if (targetId && rootRef.value) {
    const buttons = Array.from(rootRef.value.querySelectorAll<HTMLElement>('[data-user-id]'));
    const match = buttons.find((b) => b.dataset.userId === targetId);
    if (match) {
      match.focus();
      return;
    }
  }
  searchInputRef.value?.focus();
};

// Busca e filtros (F17)
const userSearchQuery = ref('');
const userFilterRole = ref<'' | 'admin' | 'parceria' | 'parceria_estabelecimento'>('');
const userFilterStatus = ref<'' | 'ativo' | 'inativo'>('');
const availableEstablishments = ref<PartnerEstablishment[]>([]);
const isLoadingEstablishments = ref(false);

const hasActiveUserFilters = computed(() =>
  Boolean(userSearchQuery.value.trim() || userFilterRole.value || userFilterStatus.value)
);

const clearUserFilters = () => {
  userSearchQuery.value = '';
  userFilterRole.value = '';
  userFilterStatus.value = '';
};

// Estado de Gestão de Usuários
const panelUsers = ref<MulteiPanelManagedUser[]>([]);
const isLoadingUsers = ref(false);
const usersLoadError = ref('');
const isSavingUser = ref(false);
const userFormMode = ref<'create' | 'edit'>('create');
const editingUserId = ref<string | null>(null);
const userFeedbackError = ref('');
const userFeedbackMessage = ref('');
const userFeedbackTone = ref<'success' | 'warning'>('success');
const inviteResendEmail = ref('');
const userPendingDelete = ref<MulteiPanelManagedUser | null>(null);
const userPendingDeactivate = ref<MulteiPanelManagedUser | null>(null);
const isConfirmingSelfDemotion = ref(false);
const isConfirmingPasswordReset = ref(false);
const pendingNavigationAction = ref<(() => void) | null>(null);

interface UserFormState {
  role: 'admin' | 'parceria' | 'parceria_estabelecimento';
  nome: string;
  sobrenome: string;
  email: string;
  cidade: string;
  estado: string;
  estabelecimentoId: string;
  ativo: boolean;
}

const createEmptyUserForm = (): UserFormState => ({
  role: 'parceria',
  nome: '',
  sobrenome: '',
  email: '',
  cidade: '',
  estado: '',
  estabelecimentoId: '',
  ativo: true
});

const userForm = ref<UserFormState>(createEmptyUserForm());
const savedFormSnapshot = ref<string>(JSON.stringify(createEmptyUserForm()));

const fieldErrors = ref({
  nome: '',
  sobrenome: '',
  email: '',
  estado: '',
  cidade: '',
  estabelecimentoId: ''
});

const clearFieldErrors = () => {
  fieldErrors.value = { nome: '', sobrenome: '', email: '', estado: '', cidade: '', estabelecimentoId: '' };
};

const clearInlineConfirms = () => {
  userPendingDelete.value = null;
  userPendingDeactivate.value = null;
  isConfirmingSelfDemotion.value = false;
  isConfirmingPasswordReset.value = false;
  pendingNavigationAction.value = null;
};

const isLocationRequired = computed(() => userForm.value.role === 'parceria');

const loadEstablishmentsOptions = async () => {
  if (!userProfile.value || userProfile.value.role !== 'admin') return;
  isLoadingEstablishments.value = true;
  try {
    availableEstablishments.value = await fetchEstablishmentsFromFirebase();
  } catch {
    // Falha silenciosa: a lista pode ser recarregada quando necessário
  } finally {
    isLoadingEstablishments.value = false;
  }
};

const handleUserEstablishmentChange = () => {
  fieldErrors.value.estabelecimentoId = '';
  const selected = availableEstablishments.value.find(
    (e) => e.id === userForm.value.estabelecimentoId
  );
  if (selected) {
    userForm.value.estado = selected.estado;
    userForm.value.cidade = selected.cidade;
    fieldErrors.value.estado = '';
    fieldErrors.value.cidade = '';
  }
};

watch(
  () => userForm.value.role,
  (nextRole) => {
    if (nextRole === 'admin') {
      fieldErrors.value.estado = '';
      fieldErrors.value.cidade = '';
      fieldErrors.value.estabelecimentoId = '';
    } else if (nextRole === 'parceria_estabelecimento') {
      fieldErrors.value.estado = '';
      fieldErrors.value.cidade = '';
      if (availableEstablishments.value.length === 0) {
        void loadEstablishmentsOptions();
      }
    } else {
      fieldErrors.value.estabelecimentoId = '';
    }
  }
);

watch(
  () => userForm.value.cidade,
  (val) => {
    if (val.trim()) fieldErrors.value.cidade = '';
  }
);

const isOwnUser = (u?: { uid?: string; id?: string } | null): boolean => {
  const myUid = userProfile.value?.uid;
  if (!myUid || !u) return false;
  return u.uid === myUid || u.id === myUid;
};

const selectedManagedUser = computed(
  () => panelUsers.value.find((u) => u.id === editingUserId.value) || null
);

const isEditingOwnAccount = computed(
  () => userFormMode.value === 'edit' && isOwnUser(selectedManagedUser.value)
);

const isFormDirty = computed(() => JSON.stringify(userForm.value) !== savedFormSnapshot.value);

const emailDescribedBy = computed(() =>
  [
    userFormMode.value === 'create' ? 'user-invite-hint' : '',
    fieldErrors.value.email ? 'user-email-error' : ''
  ]
    .filter(Boolean)
    .join(' ') || undefined
);

const getUserDisplayName = (u: MulteiPanelManagedUser) =>
  u.nomeCompleto || `${u.nome || ''} ${u.sobrenome || ''}`.trim() || 'Sem nome';

const filteredUsers = computed(() => {
  const q = normalizePanelSearch(userSearchQuery.value);
  return panelUsers.value.filter((u) => {
    if (userFilterRole.value) {
      const role =
        u.role === 'parceria_estabelecimento'
          ? 'parceria_estabelecimento'
          : u.role === 'parceria'
            ? 'parceria'
            : 'admin';
      if (role !== userFilterRole.value) return false;
    }
    if (userFilterStatus.value === 'ativo' && !u.ativo) return false;
    if (userFilterStatus.value === 'inativo' && u.ativo) return false;
    if (q) {
      const haystack = normalizePanelSearch(
        [getUserDisplayName(u), u.email, u.cidade, u.estado, u.estabelecimentoNome]
          .filter(Boolean)
          .join(' ')
      );
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
});

// F47: ao trocar UF, limpa a cidade sem forçar capital
const handleUserFormEstadoChange = () => {
  userForm.value.cidade = '';
  fieldErrors.value.estado = '';
  fieldErrors.value.cidade = '';
};

const clearUserFeedback = () => {
  userFeedbackError.value = '';
  userFeedbackMessage.value = '';
  userFeedbackTone.value = 'success';
  inviteResendEmail.value = '';
};

const setSnapshot = (form: UserFormState) => {
  savedFormSnapshot.value = JSON.stringify(form);
};

const loadPanelUsers = async () => {
  if (!userProfile.value || userProfile.value.role !== 'admin') return;
  isLoadingUsers.value = true;
  usersLoadError.value = '';
  try {
    const [usersList, estList] = await Promise.all([
      fetchPanelUsersFromFirebase(),
      fetchEstablishmentsFromFirebase().catch(() => availableEstablishments.value)
    ]);
    panelUsers.value = usersList;
    availableEstablishments.value = estList;
  } catch (err: any) {
    console.warn('[painel] Erro ao carregar usuários.', err?.code || '');
    usersLoadError.value =
      'Não foi possível carregar a lista de usuários. Verifique sua conexão e tente novamente.';
  } finally {
    isLoadingUsers.value = false;
  }
};

const startCreateUser = (opts?: { openDetail?: boolean }) => {
  userFormMode.value = 'create';
  editingUserId.value = null;
  clearInlineConfirms();
  clearFieldErrors();
  clearUserFeedback();
  const empty = createEmptyUserForm();
  userForm.value = empty;
  setSnapshot(empty);
  if (opts?.openDetail) void openMobileDetail();
};

const selectUserForEdit = (u: MulteiPanelManagedUser, opts?: { openDetail?: boolean }) => {
  const uf = (u.estado || '').trim().toUpperCase();
  userFormMode.value = 'edit';
  editingUserId.value = u.id;
  clearInlineConfirms();
  clearFieldErrors();
  clearUserFeedback();
  const next: UserFormState = {
    role:
      u.role === 'parceria_estabelecimento'
        ? 'parceria_estabelecimento'
        : u.role === 'parceria'
          ? 'parceria'
          : 'admin',
    nome: u.nome || '',
    sobrenome: u.sobrenome || '',
    email: u.email || '',
    cidade: u.cidade || '',
    estado: (BRAZIL_STATES as readonly string[]).includes(uf) ? uf : '',
    estabelecimentoId: u.estabelecimentoId || '',
    ativo: u.ativo !== false
  };
  userForm.value = next;
  setSnapshot(next);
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

const cancelPendingNavigation = () => {
  pendingNavigationAction.value = null;
};

const confirmPendingNavigation = () => {
  const fn = pendingNavigationAction.value;
  pendingNavigationAction.value = null;
  fn?.();
};

const requestStartCreateUser = () => {
  void runWithDirtyGuard(() => startCreateUser({ openDetail: true }));
};

const requestSelectUser = (u: MulteiPanelManagedUser, opts?: { openDetail?: boolean }) => {
  if (userFormMode.value === 'edit' && editingUserId.value === u.id) {
    if (opts?.openDetail) void openMobileDetail();
    return;
  }
  void runWithDirtyGuard(() => selectUserForEdit(u, opts));
};

const translateUserCrudError = (err: any): string => {
  const code = String(err?.code || '').toLowerCase();
  const raw = `${code} ${err?.message || ''}`.toLowerCase();
  if (code === 'permission_denied' || raw.includes('permission-denied')) {
    return 'Somente administradores podem executar esta ação.';
  }
  if (raw.includes('email-already-in-use')) {
    return 'Não foi possível criar o acesso com este e-mail. Verifique se a pessoa já está na lista ou use outro e-mail.';
  }
  if (raw.includes('invalid-email')) {
    return 'O formato do e-mail informado é inválido.';
  }
  if (raw.includes('password-does-not-meet-requirements') || raw.includes('weak-password')) {
    return 'A senha não atende à política de segurança: pelo menos 6 caracteres, com letra maiúscula, letra minúscula, número e caractere especial.';
  }
  if (raw.includes('network-request-failed')) {
    return 'Falha de conexão com a internet. Verifique sua rede e tente novamente.';
  }
  if (raw.includes('too-many-requests')) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
  }
  if (!code && typeof err?.message === 'string' && err.message.trim()) {
    return err.message.trim();
  }
  return 'Não foi possível concluir a operação. Tente novamente.';
};

const validateUserForm = async (): Promise<boolean> => {
  clearFieldErrors();
  let firstInvalid: HTMLElement | null = null;

  if (!userForm.value.nome.trim()) {
    fieldErrors.value.nome = 'Informe o nome.';
    firstInvalid = firstInvalid || nomeInputRef.value;
  }
  if (!userForm.value.sobrenome.trim()) {
    fieldErrors.value.sobrenome = 'Informe o sobrenome.';
    firstInvalid = firstInvalid || sobrenomeInputRef.value;
  }
  const email = userForm.value.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.value.email = 'Informe um endereço de e-mail válido.';
    firstInvalid = firstInvalid || emailInputRef.value;
  }
  if (userForm.value.role === 'parceria_estabelecimento' && !userForm.value.estabelecimentoId) {
    fieldErrors.value.estabelecimentoId = 'Selecione o estabelecimento parceiro.';
    firstInvalid = firstInvalid || estabSelectRef.value;
  }
  if (isLocationRequired.value) {
    if (!userForm.value.estado) {
      fieldErrors.value.estado = 'Selecione o estado (UF) da parceria.';
      firstInvalid = firstInvalid || estadoSelectRef.value;
    }
    if (!userForm.value.cidade.trim()) {
      fieldErrors.value.cidade = 'Informe a cidade da parceria.';
      firstInvalid = firstInvalid || document.getElementById('user-cidade');
    }
  }

  if (firstInvalid) {
    await nextTick();
    firstInvalid.focus();
    return false;
  }
  return true;
};

const handleSaveUser = async () => {
  if (isSavingUser.value) return;
  clearUserFeedback();
  userPendingDelete.value = null;
  userPendingDeactivate.value = null;

  if (!(await validateUserForm())) return;

  // F10: impede auto-desativação e pede confirmação explícita para auto-rebaixamento de admin
  if (isEditingOwnAccount.value) {
    userForm.value.ativo = true;
    const wasAdmin = selectedManagedUser.value?.role === 'admin';
    if (wasAdmin && userForm.value.role !== 'admin' && !isConfirmingSelfDemotion.value) {
      isConfirmingSelfDemotion.value = true;
      await nextTick();
      selfDemoteBannerRef.value?.scrollIntoView({ block: 'nearest' });
      selfDemoteCancelBtnRef.value?.focus();
      return;
    }
  }

  await executeSaveUser();
};

const cancelSelfDemotion = () => {
  isConfirmingSelfDemotion.value = false;
  document.getElementById('user-role')?.focus();
};

const executeSaveUser = async () => {
  if (isSavingUser.value) return;
  isConfirmingSelfDemotion.value = false;
  isSavingUser.value = true;
  try {
    const selectedEst =
      userForm.value.role === 'parceria_estabelecimento'
        ? availableEstablishments.value.find((e) => e.id === userForm.value.estabelecimentoId)
        : undefined;
    if (userFormMode.value === 'create') {
      const created = await createPanelUserInFirebase({
        role: userForm.value.role,
        nome: userForm.value.nome,
        sobrenome: userForm.value.sobrenome,
        email: userForm.value.email,
        cidade: userForm.value.cidade || selectedEst?.cidade || '',
        estado: userForm.value.estado || selectedEst?.estado || '',
        estabelecimentoId: selectedEst?.id || userForm.value.estabelecimentoId || undefined,
        estabelecimentoNome: selectedEst?.nome || undefined,
        ativo: userForm.value.ativo
      });
      await loadPanelUsers();
      selectUserForEdit(created);
      if (created.inviteSent) {
        userFeedbackTone.value = 'success';
        userFeedbackMessage.value = `Usuário "${created.nomeCompleto}" criado. Enviamos um convite para ${created.email} criar a senha de acesso.`;
      } else {
        // F26: destaque âmbar de aviso quando o convite falhou
        userFeedbackTone.value = 'warning';
        userFeedbackMessage.value = `Usuário "${created.nomeCompleto}" criado, mas o convite não foi enviado por e-mail. Use “Reenviar convite” para tentar novamente.`;
        inviteResendEmail.value = created.email;
      }
      announceSr(userFeedbackMessage.value);
    } else if (editingUserId.value) {
      await updatePanelUserInFirebase(editingUserId.value, {
        role: userForm.value.role,
        nome: userForm.value.nome,
        sobrenome: userForm.value.sobrenome,
        email: userForm.value.email,
        cidade: userForm.value.cidade || selectedEst?.cidade || '',
        estado: userForm.value.estado || selectedEst?.estado || '',
        estabelecimentoId: selectedEst?.id || userForm.value.estabelecimentoId || undefined,
        estabelecimentoNome: selectedEst?.nome || undefined,
        ativo: isEditingOwnAccount.value ? true : userForm.value.ativo
      });
      setSnapshot(userForm.value);
      await loadPanelUsers();
      if (userProfile.value && editingUserId.value === userProfile.value.uid) {
        const refreshed = await refreshCurrentMulteiPanelProfile();
        if (refreshed) {
          await props.afterOwnProfileRefresh(refreshed);
        }
      }
      userFeedbackTone.value = 'success';
      userFeedbackMessage.value = 'Dados do usuário atualizados com sucesso.';
      announceSr(userFeedbackMessage.value);
    }
  } catch (err: any) {
    userFeedbackError.value = translateUserCrudError(err);
  } finally {
    isSavingUser.value = false;
  }
};

const requestToggleUserActive = async (u: MulteiPanelManagedUser, event?: Event) => {
  if (isSavingUser.value) return;
  if (isOwnUser(u) && u.ativo) {
    userFeedbackError.value = 'Você não pode desativar sua própria conta.';
    return;
  }
  if (u.ativo) {
    deactivateReturnFocusEl = (event?.currentTarget as HTMLElement | null) || null;
    clearUserFeedback();
    clearInlineConfirms();
    if (editingUserId.value !== u.id) {
      selectUserForEdit(u, { openDetail: true });
    } else if (isMobile.value) {
      mobileDetailOpen.value = true;
    }
    userPendingDeactivate.value = u;
    await nextTick();
    deactivateBannerRef.value?.scrollIntoView({ block: 'nearest' });
    deactivateCancelBtnRef.value?.focus();
    return;
  }
  await executeToggleUserActive(u, true);
};

const cancelDeactivateUser = async () => {
  userPendingDeactivate.value = null;
  await nextTick();
  const el = deactivateReturnFocusEl;
  deactivateReturnFocusEl = null;
  if (el && el.isConnected) el.focus();
};

const confirmDeactivateUser = async () => {
  const target = userPendingDeactivate.value;
  if (!target) return;
  userPendingDeactivate.value = null;
  deactivateReturnFocusEl = null;
  await executeToggleUserActive(target, false);
};

const executeToggleUserActive = async (u: MulteiPanelManagedUser, nextActive: boolean) => {
  if (isSavingUser.value) return;
  clearUserFeedback();
  isSavingUser.value = true;
  try {
    await togglePanelUserActiveInFirebase(u.id, nextActive);
    await loadPanelUsers();
    if (editingUserId.value === u.id) {
      userForm.value.ativo = nextActive;
      setSnapshot(userForm.value);
    }
    userFeedbackTone.value = 'success';
    userFeedbackMessage.value = nextActive
      ? `Usuário "${getUserDisplayName(u)}" ativado com sucesso.`
      : `Usuário "${getUserDisplayName(u)}" desativado com sucesso.`;
    announceSr(userFeedbackMessage.value);
  } catch (err: any) {
    userFeedbackError.value = translateUserCrudError(err);
  } finally {
    isSavingUser.value = false;
  }
};

// F9: role="group", foco em Cancelar, scrollIntoView e retorno do foco ao botão Excluir
const promptDeleteUser = async (u: MulteiPanelManagedUser, event?: Event) => {
  if (isOwnUser(u)) {
    userFeedbackError.value = 'Você não pode excluir sua própria conta.';
    return;
  }
  deleteReturnFocusEl = (event?.currentTarget as HTMLElement | null) || null;
  clearUserFeedback();
  clearInlineConfirms();
  if (editingUserId.value !== u.id) {
    selectUserForEdit(u, { openDetail: true });
  } else if (isMobile.value) {
    mobileDetailOpen.value = true;
  }
  userPendingDelete.value = u;
  await nextTick();
  deleteBannerRef.value?.scrollIntoView({ block: 'nearest' });
  deleteCancelBtnRef.value?.focus();
};

const cancelDeleteUser = async () => {
  userPendingDelete.value = null;
  await nextTick();
  const el = deleteReturnFocusEl;
  deleteReturnFocusEl = null;
  if (el && el.isConnected) el.focus();
};

const confirmDeleteUser = async () => {
  const target = userPendingDelete.value;
  if (!target || isSavingUser.value || isOwnUser(target)) return;
  isSavingUser.value = true;
  clearUserFeedback();
  try {
    await deletePanelUserFromFirebase(target.id);
    const deletedName = getUserDisplayName(target);
    userPendingDelete.value = null;
    deleteReturnFocusEl = null;
    await loadPanelUsers();
    startCreateUser();
    userFeedbackTone.value = 'success';
    userFeedbackMessage.value = `Usuário "${deletedName}" excluído com sucesso.`;
    announceSr(userFeedbackMessage.value);
  } catch (err: any) {
    userFeedbackError.value = translateUserCrudError(err);
  } finally {
    isSavingUser.value = false;
  }
};

const promptPasswordReset = async () => {
  if (!userForm.value.email.trim() || isSavingUser.value) return;
  isConfirmingPasswordReset.value = true;
  await nextTick();
  resetCancelBtnRef.value?.focus();
};

const cancelPasswordReset = async () => {
  isConfirmingPasswordReset.value = false;
  await nextTick();
  resetTriggerBtnRef.value?.focus();
};

const confirmSendPasswordReset = async () => {
  isConfirmingPasswordReset.value = false;
  await handleSendPasswordReset();
};

const handleSendPasswordReset = async (options?: { asInvite?: boolean; email?: string }) => {
  const email = (options?.email || userForm.value.email || '').trim();
  if (!email || isSavingUser.value) return;
  clearUserFeedback();
  isSavingUser.value = true;
  try {
    await sendPanelUserPasswordReset(email);
    userFeedbackTone.value = 'success';
    userFeedbackMessage.value = options?.asInvite
      ? `Convite reenviado para ${email}.`
      : `E-mail de redefinição de senha enviado para ${email}.`;
    announceSr(userFeedbackMessage.value);
  } catch (err: any) {
    userFeedbackError.value = translateUserCrudError(err);
    if (options?.asInvite) {
      inviteResendEmail.value = email;
    }
  } finally {
    isSavingUser.value = false;
  }
};

const handleResendInvite = () => {
  const email = inviteResendEmail.value;
  if (!email) return;
  void handleSendPasswordReset({ asInvite: true, email });
};

// Manutenção técnica: backfill de chaves de cidade (F30)
const backfillState = ref<'idle' | 'confirm' | 'running' | 'done' | 'error'>('idle');
const backfillProgress = ref<CityKeysBackfillProgress | null>(null);
const backfillResult = ref<{ updated: number; scanned: number } | null>(null);
const backfillError = ref('');
const backfillStartRef = ref<HTMLButtonElement | null>(null);
const backfillCancelRef = ref<HTMLButtonElement | null>(null);

const BACKFILL_COLLECTION_LABELS: Record<string, string> = {
  ocorrencias: 'ocorrências',
  resolvidos: 'resoluções',
  reportadas: 'reportes'
};

const getBackfillCollectionLabel = (collectionName: string) =>
  BACKFILL_COLLECTION_LABELS[collectionName] || 'registros';

const formatCount = (n: number) => Number(n || 0).toLocaleString('pt-BR');

const handleBeforeUnload = (event: BeforeUnloadEvent) => {
  if (backfillState.value !== 'running') return;
  event.preventDefault();
  event.returnValue = '';
};

watch(backfillState, (state) => {
  if (typeof window === 'undefined') return;
  if (state === 'running') {
    window.addEventListener('beforeunload', handleBeforeUnload);
  } else {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  }
});

const askBackfillConfirmation = async () => {
  if (!isAdminRole.value) return;
  backfillError.value = '';
  backfillState.value = 'confirm';
  await nextTick();
  backfillCancelRef.value?.focus();
};

const cancelBackfill = async () => {
  backfillState.value = backfillResult.value ? 'done' : 'idle';
  await nextTick();
  backfillStartRef.value?.focus();
};

const runBackfill = async () => {
  if (!isAdminRole.value || backfillState.value === 'running') return;
  backfillState.value = 'running';
  backfillProgress.value = null;
  backfillResult.value = null;
  backfillError.value = '';
  announceSr('Otimização das consultas por cidade iniciada.');
  try {
    const result = await backfillCityKeys({
      onProgress: (progress) => {
        backfillProgress.value = { ...progress };
      }
    });
    backfillResult.value = {
      updated: Number(result?.updated || 0),
      scanned: Number(result?.scanned || 0)
    };
    backfillState.value = 'done';
    announceSr(
      `Otimização concluída: ${formatCount(backfillResult.value.scanned)} registros verificados e ${formatCount(backfillResult.value.updated)} atualizados.`
    );
  } catch (err: any) {
    const code = String(err?.code || '').toLowerCase();
    backfillError.value =
      code === 'permission_denied' || code.includes('permission-denied')
        ? 'Somente administradores podem executar esta ação.'
        : 'Não foi possível concluir a otimização agora. Tente novamente mais tarde.';
    backfillState.value = 'error';
    console.warn('[painel] Otimização por cidade não concluída.', err?.code || '');
  } finally {
    backfillProgress.value = null;
  }
};

watch(
  () => panelUsers.value.length,
  (count) => emit('users-count', count),
  { immediate: true }
);

const ensureLoaded = async () => {
  if (panelUsers.value.length === 0) {
    await loadPanelUsers();
  }
};

// Atalhos globais (/, J, K)
const focusSearch = () => {
  searchInputRef.value?.focus();
  searchInputRef.value?.select?.();
};

const selectAdjacent = (delta: 1 | -1) => {
  const list = filteredUsers.value;
  if (list.length === 0) return;
  const idx = editingUserId.value ? list.findIndex((u) => u.id === editingUserId.value) : -1;
  const nextIdx = idx < 0 ? 0 : Math.min(list.length - 1, Math.max(0, idx + delta));
  const next = list[nextIdx];
  if (next) requestSelectUser(next);
};

const resetState = () => {
  panelUsers.value = [];
  usersLoadError.value = '';
  clearUserFilters();
  startCreateUser();
  mobileDetailOpen.value = false;
  backfillState.value = 'idle';
  backfillProgress.value = null;
  backfillResult.value = null;
  backfillError.value = '';
};

const unregisterDirty = registerDirtyChecker?.(
  'users',
  () => isFormDirty.value || backfillState.value === 'running'
);

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mobileMql = window.matchMedia(MOBILE_QUERY);
    handleMobileChange(mobileMql);
    mobileMql.addEventListener?.('change', handleMobileChange);
  }
});

onBeforeUnmount(() => {
  unregisterDirty?.();
  if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  }
  mobileMql?.removeEventListener?.('change', handleMobileChange);
  mobileMql = null;
});

defineExpose({
  refresh: loadPanelUsers,
  refreshEstablishments: loadEstablishmentsOptions,
  ensureLoaded,
  focusSearch,
  selectAdjacent,
  resetState
});
</script>

<style scoped>
.btn-new-user {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 40px;
  padding: 0.5rem 1rem;
  border-radius: var(--pp-btn-radius);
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
  padding: 0.85rem 1rem;
  border-bottom: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
}

.users-list-title {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.users-filter-bar {
  padding: 0.75rem 0.85rem;
  border-bottom: 1px solid var(--pp-border);
  background: var(--pp-surface-alt);
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.users-filter-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

.users-clear-filters-btn {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
}

/* F74 & F77: cartão sem transition: all e sem @click em div (pseudo-elemento no botão principal) */
.user-item-card {
  position: relative;
  width: 100%;
  text-align: left;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 12px;
  padding: 0.85rem 0.95rem;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.user-item-card:hover {
  border-color: var(--pp-border-strong);
  background: var(--pp-surface-alt);
}

.user-item-card.is-selected {
  background: var(--pp-selected-bg);
  border-color: var(--pp-selected-border);
}

.user-item-card.is-inactive {
  opacity: 0.8;
}

.user-role-group {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.pill-role-admin {
  background: var(--pp-selected-bg);
  color: var(--pp-accent-ink);
  border: 1px solid var(--pp-selected-border);
}

.pill-role-parceria {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.pill-role-estabelecimento {
  background: rgba(57, 87, 128, 0.12);
  color: #395780;
  border: 1px solid rgba(57, 87, 128, 0.3);
}

:global(.painel-page.theme-dark .pill-role-estabelecimento) {
  background: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
  border-color: rgba(208, 228, 255, 0.32);
}

.user-self-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.14rem 0.52rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

/* F73: piso mínimo 0.75rem (12px) */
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
  margin: 0.45rem 0 0.15rem;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  font-size: 0.94rem;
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

.user-card-email {
  font-size: 0.82rem;
  color: var(--pp-text-secondary);
  word-break: break-word;
  margin-bottom: 0.25rem;
}

.user-card-city {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--pp-text-primary);
  margin-bottom: 0.65rem;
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
  min-height: 34px;
  padding: 0.3rem 0.65rem;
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

.user-form-card {
  padding: 0;
}

.user-form-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  padding-bottom: 1rem;
  margin-bottom: 1.15rem;
  border-bottom: 1px solid var(--pp-border);
}

.user-form-title-wrap {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.user-form-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.user-form-title:focus {
  outline: none;
}

.user-crud-form {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.user-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.95rem 1rem;
  align-items: start;
}

.label-optional {
  font-weight: 400;
  color: var(--pp-text-secondary);
}

.field-helper-text {
  margin: 0.1rem 0 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: var(--pp-text-secondary);
}

.field-inline-error {
  margin: 0.1rem 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pp-red-text);
}

.btn-password-reset-mail {
  width: 100%;
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
  padding: 0.58rem 0.95rem;
  border-radius: var(--pp-btn-radius);
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-password-reset-mail:hover:not(:disabled) {
  border-color: var(--pp-accent);
  background: var(--pp-surface-hover);
}

.inline-reset-confirm {
  padding: 0.7rem 0.85rem;
  border-radius: 10px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-selected-border);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.inline-reset-text {
  margin: 0;
  font-size: 0.84rem;
  color: var(--pp-text-primary);
}

.delete-confirm-banner {
  padding: 1rem 1.1rem;
  border-radius: 12px;
  background: var(--pp-red-bg);
  border: 1.5px solid var(--pp-red-border);
  color: var(--pp-red-text);
}

.inline-warn-confirm {
  padding: 1rem 1.1rem;
  margin-bottom: 0.25rem;
  border-radius: 12px;
  background: var(--pp-amber-bg);
  border: 1.5px solid var(--pp-amber-border);
  color: var(--pp-amber-text);
}

.delete-confirm-text {
  margin: 0 0 0.75rem;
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

.btn-confirm-delete,
.btn-confirm-warn,
.btn-confirm-accent,
.btn-cancel-delete {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 40px;
  padding: 0.48rem 0.95rem;
  border-radius: var(--pp-btn-radius);
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-confirm-delete {
  border: 1.5px solid var(--pp-danger-solid);
  background: var(--pp-danger-solid);
  color: var(--pp-danger-solid-text);
}

.btn-confirm-warn,
.btn-confirm-accent {
  border: 1.5px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
}

.btn-cancel-delete {
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
}

.user-form-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  padding-top: 0.35rem;
}

.btn-save-user {
  flex: 1 1 220px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
}

.btn-toggle-active-main,
.btn-delete-user-main {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.58rem 1rem;
  border-radius: var(--pp-btn-radius);
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-toggle-active-main {
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
}

.btn-delete-user-main {
  border: 1.5px solid var(--pp-red-border);
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
}

.btn-toggle-active-main:disabled,
.btn-delete-user-main:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.user-invite-hint {
  margin: 0;
  padding: 0.68rem 0.85rem;
  border-radius: var(--pp-btn-radius);
  background: var(--pp-surface-alt);
  border: 1px dashed var(--pp-border-strong);
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
}

.user-feedback-text {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  flex: 1 1 240px;
}

.btn-resend-invite {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  min-height: 38px;
  padding: 0.4rem 0.88rem;
  border-radius: var(--pp-btn-radius);
  border: 1.5px solid currentColor;
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
}

/* F30 & F48: manutenção técnica recolhível */
.maintenance-card {
  margin-top: 1.5rem;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 18px;
  overflow: hidden;
}

.maintenance-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--pp-text-primary);
  cursor: pointer;
  list-style: none;
}

.maintenance-summary::-webkit-details-marker {
  display: none;
}

.maintenance-summary-label {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.maintenance-card[open] .maintenance-chevron {
  transform: rotate(180deg);
}

.maintenance-body {
  padding: 0 1.25rem 1.25rem;
  border-top: 1px solid var(--pp-border);
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.maintenance-desc,
.maintenance-confirm-text,
.maintenance-progress-text {
  margin: 0.85rem 0 0;
  font-size: 0.88rem;
  line-height: 1.5;
  color: var(--pp-text-secondary);
}

.maintenance-confirm-text {
  font-weight: 600;
  color: var(--pp-text-primary);
  margin-bottom: 0.6rem;
}

.maintenance-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.btn-maintenance {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  min-height: 40px;
  padding: 0.52rem 1rem;
  border-radius: var(--pp-btn-radius);
  border: 1px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-maintenance:hover {
  background: var(--pp-accent-hover);
  border-color: var(--pp-accent-hover);
}

.maintenance-progress {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.maintenance-progress-bar {
  width: 100%;
  max-width: 420px;
  height: 0.6rem;
  accent-color: var(--pp-accent);
}

.maintenance-result {
  margin: 0;
}

@media (max-width: 960px), (pointer: coarse) {
  .btn-user-quick {
    min-height: 44px;
    padding: 0.45rem 0.78rem;
  }
}

@media (max-width: 960px) {
  .user-form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
