<template>
  <div class="painel-page container" :class="{ 'theme-dark': currentTheme === 'dark' }">
    <!-- Atalho de teclado para pular direto para a área de conteúdo do painel (Acessibilidade) -->
    <a href="#painel-main" class="painel-skip-link" @click="handleSkipToContent">Pular para o conteúdo</a>

    <!-- Anúncio acessível para leitores de tela -->
    <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {{ srAnnouncement }}
    </div>

    <!-- Barra de Navegação Superior -->
    <div class="top-nav-bar">
      <div class="top-nav-brand-group">
        <div v-if="userProfile" class="panel-brand-mark">
          <span class="panel-brand-icon" aria-hidden="true">
            <PanelIcon name="map-pin" :size="16" :stroke-width="2.2" />
          </span>
          <h1 id="painel-heading" class="panel-brand-title">Multei · Painel</h1>
        </div>

        <nav class="top-nav-left" aria-label="Links do Multei">
          <NuxtLink to="/multei" class="btn-back-multei" title="Voltar para o mapa interativo do Multei">
            <PanelIcon name="arrow-left" :size="15" />
            <span>Mapa do Multei</span>
          </NuxtLink>

          <span v-if="isDevMockMode" class="dev-mock-pill">
            <PanelIcon name="flask" :size="13" />
            <span>Mock BH</span>
            <span class="sr-only">: ambiente local com dados simulados de Belo Horizonte, sem chamadas reais ao Firebase</span>
          </span>
        </nav>
      </div>

      <div v-if="userProfile" class="user-session-bar">
        <button
          v-if="isDevMockMode"
          type="button"
          class="btn-reset-mocks"
          title="Restaurar os arquivos de resposta mockados de Belo Horizonte ao estado inicial"
          @click="handleResetBhMocks"
        >
          <PanelIcon name="refresh" :size="14" />
          <span>Resetar Mocks</span>
        </button>
        <span
          class="live-monitor-badge"
          :class="`is-${liveConnectionStatus}`"
          role="status"
        >
          <span class="live-monitor-dot" aria-hidden="true"></span>
          <span>{{ liveStatusLabel }}</span>
          <span class="sr-only">{{ liveMonitorDescription }}</span>
        </span>
        <span
          class="role-badge"
          :class="
            isAdminRole
              ? 'role-admin'
              : isEstablishmentRole
                ? 'role-estabelecimento'
                : 'role-parceiro'
          "
        >
          <PanelIcon :name="isAdminRole ? 'shield' : isEstablishmentRole ? 'store' : 'building'" :size="13" />
          <span>{{ isAdminRole ? 'Administração' : 'Parceria' }}</span>
          <span v-if="isEstablishmentRole && userProfile.estabelecimentoNome"> · {{ userProfile.estabelecimentoNome }}</span>
          <span v-else-if="!isAdminRole && userProfile.cidade"> · {{ userProfile.cidade }}</span>
        </span>
        <span class="user-name-text">
          {{ userProfile.nomeCompleto || [userProfile.nome, userProfile.sobrenome].filter(Boolean).join(' ') || userProfile.email }}
        </span>
        <button
          type="button"
          class="btn-session-help"
          aria-haspopup="dialog"
          :aria-expanded="isHelpDrawerOpen ? 'true' : 'false'"
          @click="openHelpDrawer"
        >
          <PanelIcon name="help" :size="15" />
          <span>Ajuda</span>
        </button>
        <button type="button" class="btn-logout" :disabled="isLoggingOut" @click="requestLogout">
          <PanelIcon name="logout" :size="14" />
          <span>{{ isLoggingOut ? 'Saindo...' : 'Sair' }}</span>
        </button>
      </div>
    </div>

    <!-- Aviso de expiração próxima da sessão de 24h (F36) -->
    <div
      v-if="userProfile && showSessionExpiryWarning"
      class="session-inline-banner is-warning"
      role="status"
    >
      <div class="session-inline-banner-copy">
        <PanelIcon name="clock" :size="16" />
        <span>Sua sessão de 24 horas expira em poucos minutos. Salve alterações pendentes ou continue conectado.</span>
      </div>
      <div class="session-inline-banner-actions">
        <button type="button" class="btn-session-inline-secondary" @click="extendSessionWindow">
          Continuar conectado
        </button>
      </div>
    </div>

    <!-- Confirmação inline de saída quando há rascunho ou operação ativa (F37) -->
    <div
      v-if="userProfile && isConfirmingLogout"
      class="session-inline-banner is-warning"
      role="group"
      aria-label="Confirmar saída do painel"
      @keydown.esc.prevent="cancelLogoutConfirm"
    >
      <div class="session-inline-banner-copy">
        <PanelIcon name="alert-triangle" :size="16" />
        <span>Há alterações ou rascunhos em andamento. Deseja sair mesmo assim?</span>
      </div>
      <div class="session-inline-banner-actions">
        <button
          ref="logoutCancelBtnRef"
          type="button"
          class="btn-session-inline-secondary"
          @click="cancelLogoutConfirm"
        >
          Cancelar
        </button>
        <button type="button" class="btn-session-inline-danger" :disabled="isLoggingOut" @click="handleLogout">
          {{ isLoggingOut ? 'Saindo...' : 'Sair sem salvar' }}
        </button>
      </div>
    </div>

    <div v-if="logoutError" class="session-inline-banner is-error" role="alert">
      <div class="session-inline-banner-copy">
        <PanelIcon name="alert-circle" :size="16" />
        <span>{{ logoutError }}</span>
      </div>
      <button type="button" class="btn-session-inline-secondary" @click="logoutError = ''">
        Fechar
      </button>
    </div>

    <!-- Estado de Carregamento Inicial da Autenticação (F63) -->
    <div v-if="isCheckingAuth" class="panel-skeleton-layout" role="status" aria-label="Verificando sessão de acesso">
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
      </div>
      <span class="sr-only">Verificando sessão de acesso...</span>
    </div>

    <!-- TELA DE LOGIN (Desautenticado — F62: alterna Login e Redefinir senha) -->
    <section
      v-else-if="!userProfile"
      id="painel-main"
      tabindex="-1"
      class="login-section painel-main-region"
      aria-labelledby="login-heading"
    >
      <div class="login-card">
        <div class="login-header">
          <span class="login-brand-icon" aria-hidden="true">
            <PanelIcon name="map-pin" :size="20" :stroke-width="2.1" />
          </span>
          <h1 id="login-heading" class="login-title">Painel do Multei</h1>
          <p class="login-subtitle">
            Acesso restrito à administração da Vale PcD e órgãos parceiros.
          </p>
        </div>

        <form v-if="!showForgotPassword" class="login-form" novalidate @submit.prevent="handleLogin">
          <div class="form-field">
            <label for="painel-email" class="field-label">E-mail de acesso</label>
            <input
              id="painel-email"
              ref="emailInputRef"
              v-model="loginEmail"
              type="email"
              required
              autocomplete="username"
              placeholder="seu.email@orgao.gov.br"
              class="field-input"
              :aria-invalid="loginErrorField === 'email' || loginErrorField === 'both' ? 'true' : undefined"
              :aria-describedby="loginError && (loginErrorField === 'email' || loginErrorField === 'both' || !loginErrorField) ? 'login-error-alert' : undefined"
              :disabled="isLoggingIn"
              @input="clearLoginError"
            />
          </div>

          <div class="form-field">
            <div class="login-password-label-row">
              <label for="painel-password" class="field-label">Senha</label>
              <button
                ref="forgotToggleRef"
                type="button"
                class="btn-link-forgot"
                @click="openForgotPassword"
              >
                Esqueci minha senha
              </button>
            </div>
            <div class="password-input-wrap">
              <input
                id="painel-password"
                ref="passwordInputRef"
                v-model="loginPassword"
                :type="showPassword ? 'text' : 'password'"
                required
                autocomplete="current-password"
                placeholder="Digite sua senha"
                class="field-input password-input"
                :aria-invalid="loginErrorField === 'password' || loginErrorField === 'both' ? 'true' : undefined"
                :aria-describedby="loginError && (loginErrorField === 'password' || loginErrorField === 'both' || !loginErrorField) ? 'login-error-alert' : undefined"
                :disabled="isLoggingIn"
                @input="clearLoginError"
              />
              <button
                type="button"
                class="btn-toggle-pass"
                :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'"
                :aria-pressed="showPassword ? 'true' : 'false'"
                @click="showPassword = !showPassword"
              >
                <PanelIcon :name="showPassword ? 'eye-off' : 'eye'" :size="17" />
              </button>
            </div>
          </div>

          <p v-if="loginError" id="login-error-alert" class="login-error-alert" role="alert">
            {{ loginError }}
          </p>

          <button type="submit" class="btn-login-submit" :disabled="isLoggingIn">
            <span>{{ isLoggingIn ? 'Autenticando...' : 'Entrar no painel' }}</span>
          </button>
        </form>

        <!-- Redefinir senha (substitui o formulário de login em vez de empilhar — F62) -->
        <form
          v-else
          id="painel-forgot-panel"
          class="forgot-password-form"
          novalidate
          aria-labelledby="painel-forgot-heading"
          @submit.prevent="handleForgotPassword"
        >
          <h2 id="painel-forgot-heading" class="forgot-title">Redefinir senha</h2>
          <p v-if="loginError" class="login-error-alert" role="alert">
            {{ loginError }}
          </p>
          <p class="forgot-help">
            Informe o e-mail de acesso. Se houver uma conta ativa, enviaremos um link para criar uma nova senha.
          </p>
          <div class="form-field">
            <label for="painel-forgot-email" class="field-label">E-mail de acesso</label>
            <input
              id="painel-forgot-email"
              ref="forgotEmailInputRef"
              v-model="forgotEmail"
              type="email"
              autocomplete="username"
              placeholder="seu.email@orgao.gov.br"
              class="field-input"
              :aria-invalid="forgotStatus === 'invalid' ? 'true' : undefined"
              :aria-describedby="forgotMessage ? 'painel-forgot-feedback' : undefined"
              :disabled="isSendingForgot"
              @input="clearForgotFeedback"
            />
          </div>

          <p
            v-if="forgotMessage"
            id="painel-forgot-feedback"
            class="forgot-feedback"
            :class="{
              'is-error': forgotStatus === 'invalid' || forgotStatus === 'error',
              'is-ok': forgotStatus === 'sent',
              'is-wait': forgotStatus === 'throttled'
            }"
            :role="forgotStatus === 'invalid' || forgotStatus === 'error' ? 'alert' : 'status'"
            :aria-live="forgotStatus === 'invalid' || forgotStatus === 'error' ? 'assertive' : 'polite'"
          >{{ forgotMessage }}</p>

          <div class="forgot-actions">
            <button type="button" class="btn-forgot-cancel" @click="closeForgotPassword">
              Voltar ao login
            </button>
            <button type="submit" class="btn-login-submit btn-forgot-submit" :disabled="isSendingForgot">
              <span>{{ isSendingForgot ? 'Enviando...' : 'Enviar link' }}</span>
            </button>
          </div>
        </form>

        <div class="login-footer-links">
          <p class="login-access-help">
            Não tem acesso?
            <NuxtLink to="/contato" class="login-contact-link">Fale com a Vale PcD</NuxtLink>
          </p>
          <p class="login-access-help">
            Quer registrar uma ocorrência?
            <NuxtLink to="/multei" class="login-contact-link">Abrir mapa público</NuxtLink>
          </p>
        </div>

        <div v-if="isDevMockMode" class="dev-mock-login-box">
          <p class="dev-mock-login-title">
            <PanelIcon name="flask" :size="14" />
            <span>Acesso rápido local (Mocks Belo Horizonte)</span>
          </p>
          <div class="dev-mock-login-actions">
            <button
              type="button"
              class="btn-dev-mock-login"
              :disabled="isLoggingIn"
              @click="handleDevQuickLogin('admin@valepcd.com.br')"
            >
              <PanelIcon name="shield" :size="14" />
              <span>Entrar como Admin (BH)</span>
            </button>
            <button
              type="button"
              class="btn-dev-mock-login"
              :disabled="isLoggingIn"
              @click="handleDevQuickLogin('parceria@pbh.gov.br')"
            >
              <PanelIcon name="building" :size="14" />
              <span>Entrar como Parceria PBH</span>
            </button>
            <button
              type="button"
              class="btn-dev-mock-login"
              :disabled="isLoggingIn"
              @click="handleDevQuickLogin('operacoes@patiosavassi.com.br')"
            >
              <PanelIcon name="store" :size="14" />
              <span>Entrar como Shopping Parceiro (Pátio Savassi)</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- PAINEL AUTENTICADO (Parceria acessa as abas Ocorrências da cidade e Resoluções; Admin tem acesso a todas) -->
    <section v-else class="admin-panel-section" aria-labelledby="painel-heading">
      <!-- Feedback global do envio de avisos por e-mail aos cidadãos (F3/F4) -->
      <div
        v-if="alertDispatchFeedback"
        class="session-inline-banner"
        :class="alertDispatchFeedback.tone === 'warning' ? 'is-warning' : 'is-success'"
        :role="alertDispatchFeedback.tone === 'warning' ? 'alert' : 'status'"
      >
        <div class="session-inline-banner-copy">
          <PanelIcon :name="alertDispatchFeedback.tone === 'warning' ? 'alert-triangle' : 'mail'" :size="16" />
          <span>{{ alertDispatchFeedback.message }}</span>
        </div>
        <button type="button" class="btn-session-inline-secondary" @click="alertDispatchFeedback = null">
          Fechar
        </button>
      </div>

      <!-- Fila fixa de notificações em tempo real (F20: não desloca o layout) -->
      <div
        ref="liveToastRegionRef"
        class="live-toast-region"
        role="status"
        aria-live="polite"
        aria-atomic="false"
        aria-label="Notificações em tempo real"
        @mouseenter="isToastHovered = true"
        @mouseleave="isToastHovered = false"
        @focusin="isToastFocused = true"
        @focusout="handleToastFocusOut"
      >
        <TransitionGroup name="live-toast-fade" tag="ul" class="live-toast-list">
          <li v-for="toast in liveToasts" :key="toast.key" class="live-panel-toast">
            <div class="live-panel-toast-body">
              <span class="live-panel-toast-icon" aria-hidden="true">
                <PanelIcon name="bell" :size="17" />
              </span>
              <div class="live-panel-toast-texts">
                <strong class="live-panel-toast-title">{{ getLiveToastTitle(toast) }}</strong>
                <span v-if="toast.latestSubtitle" class="live-panel-toast-subtitle">
                  <template v-if="toast.count > 1">Mais recente: </template>{{ toast.latestSubtitle }}
                </span>
              </div>
            </div>
            <div class="live-panel-toast-actions">
              <button
                type="button"
                class="btn-live-toast-view"
                @click="openLiveToast(toast)"
              >
                Ver<span class="sr-only">: {{ getLiveToastTitle(toast) }}</span>
              </button>
              <button
                type="button"
                class="btn-live-toast-dismiss"
                :aria-label="`Fechar notificação: ${getLiveToastTitle(toast)}`"
                @click="dismissLiveToast(toast.key, true)"
              >
                <PanelIcon name="close" :size="15" />
              </button>
            </div>
          </li>
        </TransitionGroup>
      </div>

      <!-- Navegação de Abas (padrão ARIA Tabs: setas, Home/End e tabindex móvel) -->
      <div class="admin-module-tabs" role="tablist" aria-label="Módulos do painel">
        <button
          v-for="(tab, idx) in moduleTabs"
          :id="`painel-tab-${tab.id}`"
          :key="tab.id"
          :ref="(el) => setModuleTabRef(tab.id, el)"
          type="button"
          role="tab"
          class="admin-module-tab-btn"
          :class="{ 'is-active': adminMainSection === tab.id }"
          :aria-selected="adminMainSection === tab.id ? 'true' : 'false'"
          :aria-controls="`painel-tabpanel-${tab.id}`"
          :tabindex="adminMainSection === tab.id ? 0 : -1"
          @click="switchAdminMainSection(tab.id)"
          @keydown="handleModuleTabKeydown($event, idx)"
        >
          <PanelIcon :name="tab.icon" :size="15" />
          <span>{{ tab.label }}</span>
          <span v-if="tab.badge !== null" class="module-tab-badge tabular-nums">
            <span class="sr-only">(</span>{{ tab.badge }}<span class="sr-only"> {{ tab.badgeSuffix }})</span>
          </span>
        </button>
      </div>

      <!-- Área de conteúdo das abas (alvo do atalho "Pular para o conteúdo") -->
      <div id="painel-main" class="painel-main-region" tabindex="-1">
        <!-- ABA (EXCLUSIVA ADMIN): REPORTES PARA MODERAR -->
        <div
          v-if="isAdminRole"
          v-show="adminMainSection === 'ocorrencias'"
          id="painel-tabpanel-ocorrencias"
          role="tabpanel"
          aria-labelledby="painel-tab-ocorrencias"
          tabindex="0"
          class="painel-tabpanel"
        >
          <PanelReportsTab
            ref="reportsTabRef"
            :active="adminMainSection === 'ocorrencias'"
            @pending-count="reportsPendingCount = $event"
          />
        </div>

        <!-- ABA (EXCLUSIVA ESTABELECIMENTO PARCEIRO): FILA DO ESTABELECIMENTO -->
        <div
          v-if="isEstablishmentRole"
          v-show="adminMainSection === 'estabelecimento_fila'"
          id="painel-tabpanel-estabelecimento_fila"
          role="tabpanel"
          aria-labelledby="painel-tab-estabelecimento_fila"
          tabindex="0"
          class="painel-tabpanel"
        >
          <PanelEstablishmentIncidentsTab
            ref="establishmentIncidentsTabRef"
            :active="adminMainSection === 'estabelecimento_fila'"
            @pending-count="establishmentPendingCount = $event"
            @data-changed="establishmentReportTabRef?.scheduleSilentRefresh()"
          />
        </div>

        <!-- ABA (EXCLUSIVA ESTABELECIMENTO PARCEIRO): RELATÓRIO ANUAL/MENSAL -->
        <div
          v-if="isEstablishmentRole"
          v-show="adminMainSection === 'estabelecimento_relatorio'"
          id="painel-tabpanel-estabelecimento_relatorio"
          role="tabpanel"
          aria-labelledby="painel-tab-estabelecimento_relatorio"
          tabindex="0"
          class="painel-tabpanel"
        >
          <PanelEstablishmentReportTab
            ref="establishmentReportTabRef"
            :active="adminMainSection === 'estabelecimento_relatorio'"
          />
        </div>

        <!-- ABA: OCORRÊNCIAS DA CIDADE (Parcerias municipais: cidade cadastrada + Ao meu redor 5km; Admin: todas) -->
        <div
          v-if="!isEstablishmentRole"
          v-show="adminMainSection === 'denuncias'"
          id="painel-tabpanel-denuncias"
          role="tabpanel"
          aria-labelledby="painel-tab-denuncias"
          tabindex="0"
          class="painel-tabpanel"
        >
          <PanelPartnerIncidentsTab
            ref="partnerTabRef"
            :active="adminMainSection === 'denuncias'"
            @badge-count="partnerTabBadgeCount = $event"
            @resolution-submitted="handlePartnerResolutionSubmitted"
          />
        </div>

        <!-- ABA: RESOLUÇÕES DE CIDADÃOS (Admin e Parcerias municipais • Coleção "resolvidos") -->
        <div
          v-if="!isEstablishmentRole"
          v-show="adminMainSection === 'resolucoes'"
          id="painel-tabpanel-resolucoes"
          role="tabpanel"
          aria-labelledby="painel-tab-resolucoes"
          tabindex="0"
          class="painel-tabpanel"
        >
          <PanelResolutionsTab
            ref="resolutionsTabRef"
            :active="adminMainSection === 'resolucoes'"
            @pending-count="resolutionsPendingCount = $event"
            @resolution-reviewed="handleResolutionReviewed"
          />
        </div>

        <!-- ABA (EXCLUSIVA ADMIN): ESTABELECIMENTOS PARCEIROS -->
        <div
          v-if="isAdminRole"
          v-show="adminMainSection === 'estabelecimentos'"
          id="painel-tabpanel-estabelecimentos"
          role="tabpanel"
          aria-labelledby="painel-tab-estabelecimentos"
          tabindex="0"
          class="painel-tabpanel"
        >
          <PanelEstablishmentsTab
            ref="establishmentsTabRef"
            :active="adminMainSection === 'estabelecimentos'"
            @establishments-count="panelEstablishmentsCount = $event"
            @establishments-updated="usersTabRef?.refreshEstablishments?.()"
          />
        </div>

        <!-- ABA (EXCLUSIVA ADMIN): USUÁRIOS -->
        <div
          v-if="isAdminRole"
          v-show="adminMainSection === 'usuarios'"
          id="painel-tabpanel-usuarios"
          role="tabpanel"
          aria-labelledby="painel-tab-usuarios"
          tabindex="0"
          class="painel-tabpanel"
        >
          <PanelUsersTab
            ref="usersTabRef"
            :active="adminMainSection === 'usuarios'"
            :after-own-profile-refresh="handleOwnProfileRefreshed"
            @users-count="panelUsersCount = $event"
          />
        </div>

        <!-- ABA (EXCLUSIVA ADMIN): PUBLICAÇÕES NO INSTAGRAM OFICIAL (mantido montado após 1ª visita — F11) -->
        <div
          v-if="isAdminRole"
          v-show="adminMainSection === 'instagram'"
          id="painel-tabpanel-instagram"
          role="tabpanel"
          aria-labelledby="painel-tab-instagram"
          tabindex="0"
          class="painel-tabpanel"
        >
          <div v-if="hasVisitedInstagram" class="instagram-management-section">
            <InstagramPublisherTab
              :admin-email="userProfile?.email || ''"
              :active="adminMainSection === 'instagram'"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- Drawer de Ajuda Contextual pós-login (F28) -->
    <div
      v-if="isHelpDrawerOpen"
      ref="helpDrawerRef"
      class="help-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="painel-help-title"
      @click.self="closeHelpDrawer"
    >
      <div class="help-drawer-panel">
        <header class="help-drawer-header">
          <h2 id="painel-help-title" class="help-drawer-title">Ajuda do painel</h2>
          <button
            type="button"
            class="btn-close-help-drawer"
            aria-label="Fechar painel de ajuda"
            @click="closeHelpDrawer"
          >
            <PanelIcon name="close" :size="18" />
          </button>
        </header>
        <div class="help-drawer-body">
          <section class="help-section">
            <h3 class="help-section-title">Critérios rápidos por área</h3>
            <ul class="help-list">
              <li v-if="isAdminRole">
                <strong>Reportes para moderar:</strong> enquanto pendente, a foto fica oculta no mapa. Remova apenas em caso de credencial visível, conteúdo impróprio ou duplicidade clara. Ao remover uma ocorrência de mobilidade urbana, inscrições de alerta por e-mail são excluídas definitivamente por LGPD.
              </li>
              <li>
                <strong>Ocorrências:</strong> apenas ocorrências de mobilidade urbana podem ser marcadas como corrigidas. Por LGPD, o envio da foto fica bloqueado caso a verificação automática de placas e rostos falhe.
              </li>
              <li>
                <strong>Resoluções de cidadãos:</strong> compare as fotos Antes e Depois. Confirmar a correção torna a foto pública e envia e-mail irreversível aos cidadãos inscritos.
              </li>
              <li v-if="isEstablishmentRole">
                <strong>Atuação no mesmo dia:</strong> ocorrências dentro do perímetro recebem o selo <em>“Administração notificada”</em>. Registre a atuação com nota pública obrigatória até <strong>23:59</strong> do dia do registro para exibir <em>“Administração atuou”</em>. Após 23:59 sem registro, a ocorrência passa a <em>“Sem atuação no dia”</em> (somente leitura) e entra como não resolvida.
              </li>
              <li v-if="isAdminRole">
                <strong>Estabelecimentos parceiros:</strong> cadastre shoppings e locais com pin + raio (50 m a 300 m) e vincule contas em <strong>Usuários</strong> com o perfil <em>Parceria de estabelecimento</em>.
              </li>
              <li v-if="isAdminRole">
                <strong>Usuários:</strong> contas novas recebem convite por e-mail para definir a própria senha. A rotina de manutenção técnica fica recolhida ao final da aba.
              </li>
              <li v-if="isAdminRole">
                <strong>Instagram:</strong> todas as publicações vão diretamente para a conta oficial fixa da Vale PcD (<strong>@pcdvale</strong>), com opção de publicar Stories, Feed ou ambos.
              </li>
            </ul>
          </section>

          <section class="help-section">
            <h3 class="help-section-title">Classificação de origem da foto</h3>
            <ul class="help-list">
              <li><strong>Classe A:</strong> tirada pela câmera no app ou da galeria com EXIF de até 1h e raio de 300 m.</li>
              <li><strong>Classe B:</strong> atende apenas a um dos critérios de EXIF ou teve número ajustado manualmente.</li>
              <li><strong>Classe C:</strong> foto da galeria sem EXIF recente e próximo.</li>
            </ul>
          </section>

          <section class="help-section">
            <h3 class="help-section-title">Atalhos de teclado</h3>
            <dl class="help-shortcuts-list">
              <div><dt>Próximo item na lista</dt><dd><kbd>J</kbd></dd></div>
              <div><dt>Item anterior na lista</dt><dd><kbd>K</kbd></dd></div>
              <div><dt>Próximo pendente</dt><dd><kbd>N</kbd></dd></div>
              <div><dt>Focar campo de busca</dt><dd><kbd>/</kbd></dd></div>
              <div><dt>Fechar modal ou confirmação</dt><dd><kbd>Esc</kbd></dd></div>
              <div><dt>Navegar fotos no lightbox</dt><dd><kbd>←</kbd> <kbd>→</kbd></dd></div>
            </dl>
          </section>

          <section class="help-section help-support-box">
            <h3 class="help-section-title">Suporte técnico</h3>
            <p class="help-support-text">
              Precisa relatar uma falha, ajustar permissões ou renovar o acesso do Instagram oficial?
            </p>
            <NuxtLink to="/contato" class="login-contact-link" @click="closeHelpDrawer">
              Falar com a equipe da Vale PcD
            </NuxtLink>
          </section>
        </div>
      </div>
    </div>

    <!-- Modal do Mapa do Multei no próprio Painel (F8 erro explícito + F39 max-height responsivo) -->
    <div
      v-if="isMulteiMapModalOpen && mapModalTarget"
      ref="multeiMapModalRef"
      class="multei-map-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="multei-map-modal-title"
      @click.self="closeMulteiLocationModal"
    >
      <div class="multei-map-modal-card">
        <header class="multei-map-modal-header">
          <div class="multei-map-modal-headings">
            <h2 id="multei-map-modal-title" class="multei-map-modal-title">
              Local no mapa · {{ formatIncidentLocation(mapModalTarget) }}
            </h2>
            <p v-if="mapIncidentsError" class="multei-map-error" role="alert">
              <PanelIcon name="alert-circle" :size="15" />
              <span>{{ mapIncidentsError }}</span>
              <button
                type="button"
                class="btn-retry-map-inline"
                @click="openMulteiLocationModalFor(mapModalTarget)"
              >
                Tentar novamente
              </button>
            </p>
            <p v-else class="multei-map-modal-subtitle">
              <template v-if="isLoadingMapIncidents">
                Carregando ocorrências próximas neste endereço...
              </template>
              <template v-else-if="sameSpotOtherIncidentsCount > 0">
                <PanelIcon name="alert-triangle" :size="15" />
                Há <strong>{{ sameSpotOtherIncidentsCount }}</strong>
                {{ sameSpotOtherIncidentsCount === 1 ? 'outra ocorrência ativa' : 'outras ocorrências ativas' }}
                num raio de 60 m deste local. Clique nos pinos do mapa para comparar fotos e datas.
              </template>
              <template v-else>
                <PanelIcon name="check-circle" :size="15" />
                Nenhuma outra ocorrência ativa encontrada num raio de 60 m. Clique no pino para ver o card como no Multei.
              </template>
            </p>
            <p class="multei-map-legend">
              <span class="multei-map-legend-pin" aria-hidden="true"></span>
              <span>Pino destacado = ocorrência selecionada</span>
            </p>
          </div>

          <div class="multei-map-modal-actions">
            <NuxtLink
              :to="`/multei?lat=${mapModalTarget.latitude}&lng=${mapModalTarget.longitude}&zoom=18`"
              target="_blank"
              rel="noopener"
              class="btn-open-multei-tab"
            >
              <span>Ver no mapa completo</span>
              <NewWindowIcon />
            </NuxtLink>
            <button
              type="button"
              class="btn-close-multei-map"
              aria-label="Fechar mapa do local"
              @click="closeMulteiLocationModal"
            >
              <PanelIcon name="close" :size="15" />
              <span>Fechar</span>
            </button>
          </div>
        </header>

        <div class="multei-map-modal-body">
          <MulteiMapDisplay
            :incidents="panelMapIncidents"
            :initial-center="{
              latitude: mapModalTarget.latitude,
              longitude: mapModalTarget.longitude,
              zoom: 18,
              isSearchResult: true
            }"
            :initial-zoom="18"
            :show-user-location-dot="false"
            :highlight-incident-id="mapModalTarget.ocorrenciaId || mapModalTarget.id"
            height="min(520px, 58dvh)"
            @marker-click="handlePanelMapMarkerClick"
          />
        </div>
      </div>
    </div>

    <!-- Modal de Detalhes de Pino Clicado dentro do Mapa de Averiguação -->
    <MulteiIncidentModal
      v-if="inspectedMapIncident"
      :incident="inspectedMapIncident"
      @close="inspectedMapIncident = null"
    />

    <!-- Modal Lightbox (F40 botão fixo 44px, F41 alt contextual, F42 navegação Anterior/Próxima e zoom 1×/2×) -->
    <div
      v-if="isLightboxOpen && lightboxPhotoUrl"
      ref="lightboxModalRef"
      class="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="painel-lightbox-title"
      @click.self="closePanelLightbox"
    >
      <button
        type="button"
        class="btn-close-lightbox"
        aria-label="Fechar foto ampliada"
        @click="closePanelLightbox"
      >
        <PanelIcon name="close" :size="18" />
        <span>Fechar</span>
      </button>

      <div class="lightbox-content">
        <div class="lightbox-toolbar">
          <h2 id="painel-lightbox-title" class="lightbox-title">
            {{ lightboxPhotoAlt || 'Foto ampliada da ocorrência' }}
            <span v-if="lightboxPhotos.length > 1" class="lightbox-counter tabular-nums">
              ({{ lightboxIndex + 1 }}/{{ lightboxPhotos.length }})
            </span>
          </h2>
          <div class="lightbox-toolbar-actions">
            <button
              v-if="lightboxPhotos.length > 1"
              type="button"
              class="btn-lightbox-tool"
              aria-label="Foto anterior"
              @click="stepLightbox(-1)"
            >
              <PanelIcon name="chevron-left" :size="16" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              class="btn-lightbox-tool"
              :aria-pressed="isLightboxZoomed ? 'true' : 'false'"
              @click="isLightboxZoomed = !isLightboxZoomed"
            >
              <PanelIcon :name="isLightboxZoomed ? 'zoom-out' : 'zoom-in'" :size="16" />
              <span>{{ isLightboxZoomed ? 'Zoom 1×' : 'Zoom 2×' }}</span>
            </button>
            <button
              v-if="lightboxPhotos.length > 1"
              type="button"
              class="btn-lightbox-tool"
              aria-label="Próxima foto"
              @click="stepLightbox(1)"
            >
              <span>Próxima</span>
              <PanelIcon name="chevron-right" :size="16" />
            </button>
          </div>
        </div>
        <div class="lightbox-stage" :class="{ 'is-zoomed': isLightboxZoomed }">
          <img
            :src="lightboxPhotoUrl"
            :alt="lightboxPhotoAlt || 'Foto ampliada da ocorrência'"
            class="lightbox-img"
            :class="{ 'is-zoomed': isLightboxZoomed }"
            @click="isLightboxZoomed = !isLightboxZoomed"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import InstagramPublisherTab from '~/components/multei/InstagramPublisherTab.vue';
import PanelReportsTab from '~/components/multei/panel/PanelReportsTab.vue';
import PanelPartnerIncidentsTab from '~/components/multei/panel/PanelPartnerIncidentsTab.vue';
import PanelResolutionsTab from '~/components/multei/panel/PanelResolutionsTab.vue';
import PanelUsersTab from '~/components/multei/panel/PanelUsersTab.vue';
import PanelEstablishmentsTab from '~/components/multei/panel/PanelEstablishmentsTab.vue';
import PanelEstablishmentIncidentsTab from '~/components/multei/panel/PanelEstablishmentIncidentsTab.vue';
import PanelEstablishmentReportTab from '~/components/multei/panel/PanelEstablishmentReportTab.vue';
import PanelIcon, { type PanelIconName } from '~/components/multei/panel/PanelIcon.vue';
import { useModalAccessibility } from '~/composables/useModalAccessibility';
import {
  provideMulteiPanelShared,
  getPanelDistanceMeters as getDistanceMeters,
  formatPanelIncidentLocation as formatIncidentLocation,
  formatResolutionAlertFeedback,
  type PanelLightboxPhoto
} from '~/composables/useMulteiPanelShared';
import { normalizeState } from '~/services/geoService';
import { normalizeSearchText } from '~/services/ibgeService';
import { triggerResolutionAlerts } from '~/services/multeiResolutionAlerts';
import {
  signInMulteiPanel,
  signOutMulteiPanel,
  subscribeToMulteiPanelAuth,
  fetchIncidentsByVisibleArea,
  subscribeToMulteiLiveEvents,
  subscribePanelChanges,
  requestPanelPasswordReset,
  normalizeCityKey,
  isFirebaseMockEnabled,
  resetFirebaseMockStore,
  type MulteiLiveDeltaEvent,
  type PanelChangeEvent,
  type MulteiPanelUserProfile,
  type ResolvedIncidentPanelItem,
  type ResolutionReviewDecision
} from '~/services/firebaseService';

const themeCookie = useCookie('theme', { default: () => 'light' });
const currentTheme = useState('theme', () => themeCookie.value || 'light');
const isDevMockMode = ref(Boolean(import.meta.dev));

useHead({
  title: 'Painel de Averiguação | Multei • Vale PcD',
  htmlAttrs: {
    class: 'ads-suppressed'
  },
  bodyAttrs: {
    class: 'ads-suppressed'
  },
  meta: [
    {
      name: 'robots',
      content: 'noindex, nofollow'
    }
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' }
  ]
});

const isCheckingAuth = ref(true);
const userProfile = ref<MulteiPanelUserProfile | null>(null);

const isAdminRole = computed(() => userProfile.value?.role === 'admin');
const isEstablishmentRole = computed(() => userProfile.value?.role === 'parceria_estabelecimento');

const loginEmail = ref('');
const loginPassword = ref('');
const showPassword = ref(false);
const isLoggingIn = ref(false);
const loginError = ref('');
const loginErrorField = ref<'' | 'email' | 'password' | 'both'>('');
const emailInputRef = ref<HTMLInputElement | null>(null);
const passwordInputRef = ref<HTMLInputElement | null>(null);

const clearLoginError = () => {
  if (loginError.value) {
    loginError.value = '';
    loginErrorField.value = '';
  }
};

// "Esqueci minha senha": resposta sempre neutra (nunca revela se o e-mail está cadastrado)
const showForgotPassword = ref(false);
const forgotEmail = ref('');
const forgotMessage = ref('');
const forgotStatus = ref<'' | 'sent' | 'throttled' | 'invalid' | 'error'>('');
const isSendingForgot = ref(false);
const forgotEmailInputRef = ref<HTMLInputElement | null>(null);
const forgotToggleRef = ref<HTMLButtonElement | null>(null);

const clearForgotFeedback = () => {
  if (forgotStatus.value === 'invalid' || forgotStatus.value === 'error') {
    forgotStatus.value = '';
    forgotMessage.value = '';
  }
};

const resetForgotPasswordState = () => {
  showForgotPassword.value = false;
  forgotStatus.value = '';
  forgotMessage.value = '';
  isSendingForgot.value = false;
};

const openForgotPassword = async () => {
  showForgotPassword.value = true;
  if (!forgotEmail.value) {
    forgotEmail.value = loginEmail.value.trim();
  }
  forgotStatus.value = '';
  forgotMessage.value = '';
  await nextTick();
  forgotEmailInputRef.value?.focus();
};

const closeForgotPassword = async () => {
  resetForgotPasswordState();
  await nextTick();
  forgotToggleRef.value?.focus();
};

const handleForgotPassword = async () => {
  if (isSendingForgot.value) return;
  forgotStatus.value = '';
  forgotMessage.value = '';
  isSendingForgot.value = true;
  try {
    const result = await requestPanelPasswordReset(forgotEmail.value);
    if (result.invalidEmail) {
      forgotStatus.value = 'invalid';
      forgotMessage.value = 'Informe um e-mail válido (exemplo: seu.email@orgao.gov.br).';
      await nextTick();
      forgotEmailInputRef.value?.focus();
    } else if (result.throttled) {
      const secs = Math.max(1, Number(result.retryInSeconds) || 1);
      forgotStatus.value = 'throttled';
      forgotMessage.value =
        secs === 1
          ? 'Um link foi pedido há pouco. Aguarde 1 segundo para pedir outro.'
          : `Um link foi pedido há pouco. Aguarde ${secs} segundos para pedir outro.`;
    } else {
      forgotStatus.value = 'sent';
      forgotMessage.value = 'Se o e-mail estiver cadastrado, você receberá um link em instantes.';
    }
  } catch {
    forgotStatus.value = 'error';
    forgotMessage.value = 'Não foi possível enviar o pedido agora. Tente novamente em instantes.';
  } finally {
    isSendingForgot.value = false;
  }
};

type PanelSection =
  | 'ocorrencias'
  | 'denuncias'
  | 'resolucoes'
  | 'estabelecimentos'
  | 'estabelecimento_fila'
  | 'estabelecimento_relatorio'
  | 'usuarios'
  | 'instagram';
const VALID_PANEL_SECTIONS: PanelSection[] = [
  'ocorrencias',
  'denuncias',
  'resolucoes',
  'estabelecimentos',
  'estabelecimento_fila',
  'estabelecimento_relatorio',
  'usuarios',
  'instagram'
];
const SESSION_STARTED_KEY = 'multei_panel_session_started_at';
const SESSION_RESUME_KEY = 'multei_panel_resume_section';
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;
const SESSION_WARN_BEFORE_MS = 5 * 60 * 1000;

const route = useRoute();
const router = useRouter();

const adminMainSection = ref<PanelSection>('ocorrencias');
const hasVisitedInstagram = ref(false);
const isHelpDrawerOpen = ref(false);
const helpDrawerRef = ref<HTMLElement | null>(null);
const isConfirmingLogout = ref(false);
const isLoggingOut = ref(false);
const logoutError = ref('');
const logoutCancelBtnRef = ref<HTMLButtonElement | null>(null);
const showSessionExpiryWarning = ref(false);
const alertDispatchFeedback = ref<{ tone: 'success' | 'warning'; message: string } | null>(null);
let alertFeedbackTimer: ReturnType<typeof setTimeout> | null = null;
let sessionExpiryTimer: ReturnType<typeof setInterval> | null = null;

type LiveConnectionStatus = 'live' | 'mock' | 'offline' | 'reconnecting';
const isBrowserOnline = ref(true);
const isRealtimeSubscribed = ref(false);
const realtimeFailed = ref(false);

const liveConnectionStatus = computed<LiveConnectionStatus>(() => {
  if (!isBrowserOnline.value) return 'offline';
  if (isDevMockMode.value) return 'mock';
  if (realtimeFailed.value) return 'reconnecting';
  return isRealtimeSubscribed.value ? 'live' : 'reconnecting';
});

const liveStatusLabel = computed(() => {
  switch (liveConnectionStatus.value) {
    case 'offline':
      return 'Offline';
    case 'mock':
      return 'Simulado';
    case 'reconnecting':
      return 'Reconectando';
    default:
      return 'Ao vivo';
  }
});

const dirtyCheckers = new Map<string, () => boolean>();
const registerDirtyChecker = (key: string, checker: () => boolean) => {
  dirtyCheckers.set(key, checker);
  return () => {
    dirtyCheckers.delete(key);
  };
};

const hasAnyUnsavedWork = (): boolean => {
  for (const checker of dirtyCheckers.values()) {
    try {
      if (checker()) return true;
    } catch {}
  }
  return false;
};

const openHelpDrawer = () => {
  isHelpDrawerOpen.value = true;
};

const closeHelpDrawer = () => {
  isHelpDrawerOpen.value = false;
};

useModalAccessibility({
  modalRef: helpDrawerRef,
  isOpen: isHelpDrawerOpen,
  onRequestClose: () => {
    closeHelpDrawer();
    return 'closed';
  }
});

const showAlertDispatchFeedback = (feedback: { tone: 'success' | 'warning'; message: string }) => {
  alertDispatchFeedback.value = feedback;
  announceSr(feedback.message);
  if (alertFeedbackTimer) clearTimeout(alertFeedbackTimer);
  alertFeedbackTimer = setTimeout(() => {
    alertDispatchFeedback.value = null;
    alertFeedbackTimer = null;
  }, feedback.tone === 'warning' ? 14000 : 8000);
};

// Abas (componentes em components/multei/panel). Cada aba guarda o próprio estado;
// a casca só orquestra carregamentos, tempo real e contadores das abas.
const reportsTabRef = ref<InstanceType<typeof PanelReportsTab> | null>(null);
const partnerTabRef = ref<InstanceType<typeof PanelPartnerIncidentsTab> | null>(null);
const resolutionsTabRef = ref<InstanceType<typeof PanelResolutionsTab> | null>(null);
const usersTabRef = ref<InstanceType<typeof PanelUsersTab> | null>(null);
const establishmentsTabRef = ref<InstanceType<typeof PanelEstablishmentsTab> | null>(null);
const establishmentIncidentsTabRef = ref<InstanceType<typeof PanelEstablishmentIncidentsTab> | null>(null);
const establishmentReportTabRef = ref<InstanceType<typeof PanelEstablishmentReportTab> | null>(null);

const reportsPendingCount = ref(0);
const partnerTabBadgeCount = ref<number | null>(null);
const resolutionsPendingCount = ref(0);
const panelUsersCount = ref(0);
const panelEstablishmentsCount = ref(0);
const establishmentPendingCount = ref(0);

// Abas de módulos (padrão ARIA Tabs). Os ids internos foram mantidos por compatibilidade com as abas.
interface PanelModuleTab {
  id: PanelSection;
  label: string;
  icon: PanelIconName;
  badge: number | null;
  badgeSuffix: string;
}

const moduleTabs = computed<PanelModuleTab[]>(() => {
  if (isEstablishmentRole.value) {
    return [
      {
        id: 'estabelecimento_fila',
        label: 'Ocorrências',
        icon: 'store',
        badge: establishmentPendingCount.value,
        badgeSuffix: 'pendentes hoje'
      },
      {
        id: 'estabelecimento_relatorio',
        label: 'Relatório',
        icon: 'trending-up',
        badge: null,
        badgeSuffix: ''
      }
    ];
  }
  const tabs: PanelModuleTab[] = [];
  if (isAdminRole.value) {
    tabs.push({
      id: 'ocorrencias',
      label: 'Reportes para moderar',
      icon: 'flag',
      badge: reportsPendingCount.value,
      badgeSuffix: 'pendentes'
    });
  }
  tabs.push({
    id: 'denuncias',
    label: isAdminRole.value ? 'Ocorrências' : 'Ocorrências da cidade',
    icon: 'map-pin',
    badge: partnerTabBadgeCount.value,
    badgeSuffix: 'em aberto'
  });
  tabs.push({
    id: 'resolucoes',
    label: 'Resoluções de cidadãos',
    icon: 'check-circle',
    badge: resolutionsPendingCount.value,
    badgeSuffix: 'pendentes'
  });
  if (isAdminRole.value) {
    tabs.push({
      id: 'estabelecimentos',
      label: 'Estabelecimentos',
      icon: 'store',
      badge: panelEstablishmentsCount.value > 0 ? panelEstablishmentsCount.value : null,
      badgeSuffix: 'cadastrados'
    });
    tabs.push({
      id: 'usuarios',
      label: 'Usuários',
      icon: 'users',
      badge: panelUsersCount.value > 0 ? panelUsersCount.value : null,
      badgeSuffix: 'cadastrados'
    });
    tabs.push({ id: 'instagram', label: 'Instagram', icon: 'instagram', badge: null, badgeSuffix: '' });
  }
  return tabs;
});

const moduleTabRefs = new Map<PanelSection, HTMLElement>();

const setModuleTabRef = (id: PanelSection, el: unknown) => {
  if (el && typeof (el as HTMLElement).focus === 'function') {
    moduleTabRefs.set(id, el as HTMLElement);
  } else {
    moduleTabRefs.delete(id);
  }
};

const handleModuleTabKeydown = (event: KeyboardEvent, idx: number) => {
  const tabs = moduleTabs.value;
  const total = tabs.length;
  if (total === 0) return;
  let nextIdx = -1;
  switch (event.key) {
    case 'ArrowRight':
      nextIdx = (idx + 1) % total;
      break;
    case 'ArrowLeft':
      nextIdx = (idx - 1 + total) % total;
      break;
    case 'Home':
      nextIdx = 0;
      break;
    case 'End':
      nextIdx = total - 1;
      break;
    default:
      return;
  }
  event.preventDefault();
  const nextTab = tabs[nextIdx];
  if (!nextTab) return;
  moduleTabRefs.get(nextTab.id)?.focus();
  void switchAdminMainSection(nextTab.id);
};

const liveMonitorDescription = computed(() => {
  if (!userProfile.value) return '';
  if (liveConnectionStatus.value === 'offline') {
    return ': sem conexão com a internet; atualizações em tempo real pausadas';
  }
  if (liveConnectionStatus.value === 'mock') {
    return ': ambiente local com dados simulados de Belo Horizonte';
  }
  if (liveConnectionStatus.value === 'reconnecting') {
    return ': tentando restabelecer a atualização automática';
  }
  return userProfile.value.role === 'admin'
    ? ': atualização automática de novos reportes, resoluções e ocorrências'
    : `: atualização automática de novas ocorrências em ${userProfile.value.cidade || 'sua cidade'}`;
});

const isLightboxOpen = ref(false);
const lightboxPhotos = ref<PanelLightboxPhoto[]>([]);
const lightboxIndex = ref(0);
const isLightboxZoomed = ref(false);
const lightboxPhotoUrl = computed(() => lightboxPhotos.value[lightboxIndex.value]?.url || '');
const lightboxPhotoAlt = computed(() => lightboxPhotos.value[lightboxIndex.value]?.alt || '');
const isMulteiMapModalOpen = ref(false);
const mapModalTarget = ref<any | null>(null);
const isLoadingMapIncidents = ref(false);
const mapIncidentsError = ref('');
const nearbyMapIncidents = ref<any[]>([]);
const inspectedMapIncident = ref<any | null>(null);
const srAnnouncement = ref('');

let unsubscribeAuth: (() => void) | null = null;
let unsubscribeLiveEvents: (() => void) | null = null;

const openPanelLightbox = (
  urlOrPhotos?: string | PanelLightboxPhoto[],
  altOrIndex?: string | number
) => {
  if (Array.isArray(urlOrPhotos)) {
    const clean = urlOrPhotos.filter((p) => p && p.url);
    if (clean.length === 0) return;
    lightboxPhotos.value = clean;
    const rawIdx = typeof altOrIndex === 'number' ? altOrIndex : 0;
    lightboxIndex.value = Math.max(0, Math.min(clean.length - 1, rawIdx));
  } else {
    if (!urlOrPhotos) return;
    lightboxPhotos.value = [{ url: urlOrPhotos, alt: String(altOrIndex || '').trim() }];
    lightboxIndex.value = 0;
  }
  isLightboxZoomed.value = false;
  isLightboxOpen.value = true;
};

const stepLightbox = (delta: number) => {
  const total = lightboxPhotos.value.length;
  if (total <= 1) return;
  lightboxIndex.value = (lightboxIndex.value + delta + total) % total;
  isLightboxZoomed.value = false;
};

const closePanelLightbox = () => {
  isLightboxOpen.value = false;
  isLightboxZoomed.value = false;
  lightboxPhotos.value = [];
  lightboxIndex.value = 0;
};

const handleSkipToContent = (event: MouseEvent) => {
  if (typeof document === 'undefined') return;
  const target = document.getElementById('painel-main');
  if (!target) return;
  event.preventDefault();
  target.focus();
  target.scrollIntoView({ block: 'start' });
};

const lightboxModalRef = ref<HTMLElement | null>(null);

useModalAccessibility({
  modalRef: lightboxModalRef,
  isOpen: isLightboxOpen,
  onRequestClose: () => {
    closePanelLightbox();
    return 'closed';
  }
});

const normalizePanelMapAddressToken = (val: any) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

const getPanelIncidentNaturezaBucket = (inc: any) =>
  String(inc?.natureza || '').trim().toLowerCase() === 'urbana' ? 'urbana' : 'transito';

const getNormalizedPanelIncidentAddressKey = (inc: any) => {
  const rua = normalizePanelMapAddressToken(inc?.rua);
  if (!rua) return '';
  const bairro = normalizePanelMapAddressToken(inc?.bairro);
  const cidade = normalizePanelMapAddressToken(inc?.cidade);
  const estado = normalizePanelMapAddressToken(inc?.estado);
  return `${getPanelIncidentNaturezaBucket(inc)}__${rua}|${bairro}|${cidade}|${estado}`;
};

const groupPanelMapIncidents = (rawList: any[]) => {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];

  const validList = rawList.filter(Boolean);
  if (validList.length === 0) return [];

  const byId = new Map<string, any>();
  for (const inc of validList) {
    if (inc?.id) {
      byId.set(String(inc.id).trim(), inc);
    }
  }

  const resolveRootKey = (inc: any) => {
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

    if (inc?.possivel_duplicidade && String(inc?.natureza || '').toLowerCase() !== 'urbana') {
      const incTime = new Date(inc.timestamp).getTime() || 0;
      for (const other of validList) {
        if (!other || other === inc || !other.id) continue;
        if (other.possivel_duplicidade) continue;
        if (String(other.natureza || '').toLowerCase() === 'urbana') continue;
        const otherTime = new Date(other.timestamp).getTime() || 0;
        const diffMs = Math.abs(incTime - otherTime);
        if (diffMs <= 2 * 60 * 1000) {
          const distMeters = getDistanceMeters(
            Number(inc.latitude),
            Number(inc.longitude),
            Number(other.latitude),
            Number(other.longitude)
          );
          if (distMeters <= 10) {
            return String(other.id).trim();
          }
        }
      }
    }

    return ownId || `${inc.latitude}_${inc.longitude}_${inc.timestamp}`;
  };

  const n = validList.length;
  const parentIdx = Array.from({ length: n }, (_, i) => i);
  const findRoot = (i: number): number => {
    let curr = i;
    while (parentIdx[curr] !== curr) {
      parentIdx[curr] = parentIdx[parentIdx[curr]];
      curr = parentIdx[curr];
    }
    return curr;
  };
  const union = (a: number, b: number) => {
    const rootA = findRoot(a);
    const rootB = findRoot(b);
    if (rootA !== rootB) {
      parentIdx[rootB] = rootA;
    }
  };

  const rootKeys = validList.map((inc) => resolveRootKey(inc));
  const addrKeys = validList.map((inc) => getNormalizedPanelIncidentAddressKey(inc));
  const natBuckets = validList.map((inc) => getPanelIncidentNaturezaBucket(inc));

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

      const distMeters = getDistanceMeters(
        Number(validList[i].latitude),
        Number(validList[i].longitude),
        Number(validList[j].latitude),
        Number(validList[j].longitude)
      );
      if (Number.isFinite(distMeters) && distMeters < 15) {
        union(i, j);
      }
    }
  }

  const addressBucketsMap = new Map<number, any[]>();
  for (let i = 0; i < n; i++) {
    const r = findRoot(i);
    if (!addressBucketsMap.has(r)) {
      addressBucketsMap.set(r, []);
    }
    addressBucketsMap.get(r)!.push(validList[i]);
  }

  const finalGroups: any[][] = [];

  for (const [, bucket] of addressBucketsMap.entries()) {
    if (bucket.length > 3) {
      // Mais de 3 denúncias (4+) no mesmo endereço/ponto e mesma natureza: agrupa em 1 pin único
      finalGroups.push(bucket);
    } else {
      // Até 3 denúncias no mesmo endereço: mantém separadas, exceto possíveis duplicidades
      const dupMap = new Map<string, any[]>();
      for (const inc of bucket) {
        const k = resolveRootKey(inc);
        if (!dupMap.has(k)) {
          dupMap.set(k, []);
        }
        dupMap.get(k)!.push(inc);
      }
      for (const [, dupGroup] of dupMap.entries()) {
        finalGroups.push(dupGroup);
      }
    }
  }

  const groupedResult: any[] = [];
  const occupiedCoordsCount = new Map<string, number>();

  for (const group of finalGroups) {
    if (group.length === 1) {
      const item = group[0];
      const coordKey = `${Number(item.latitude).toFixed(5)}_${Number(item.longitude).toFixed(5)}`;
      const seenCount = occupiedCoordsCount.get(coordKey) || 0;
      occupiedCoordsCount.set(coordKey, seenCount + 1);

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

const panelMapIncidents = computed(() => {
  const current = mapModalTarget.value;
  if (!current) return groupPanelMapIncidents(nearbyMapIncidents.value);

  const targetId = String(current.ocorrenciaId || current.id || '').trim();
  const isFromResolvidos = Boolean(current.ocorrenciaFotoUrl !== undefined);
  const isResolved = Boolean(
    current.resolvido ||
      current.resultado_revisao === 'procedente' ||
      current.status === 'procedente' ||
      current.status === 'resolvido'
  );
  const basePhoto = isFromResolvidos
    ? current.ocorrenciaFotoUrl || current.fotoUrl
    : current.fotoUrl || current.maskedImageUrl;
  const baseDesc = isFromResolvidos
    ? current.ocorrenciaDescricao || current.descricao
    : current.descricao;

  const currentAsIncident = {
    id: targetId,
    timestamp: current.ocorrenciaData || current.timestamp || current.data,
    data: current.ocorrenciaData || current.data || current.timestamp,
    latitude: current.latitude,
    longitude: current.longitude,
    foto: basePhoto,
    fotoUrl: basePhoto,
    fotoUrl2: current.fotoUrl2 || '',
    fotosUrls: Array.isArray(current.fotosUrls) ? current.fotosUrls : undefined,
    maskedImageUrl: basePhoto,
    natureza: current.natureza,
    descricao: baseDesc,
    rua: current.rua,
    bairro: current.bairro,
    cidade: current.cidade,
    estado: current.estado,
    endereco_corrigido_em: current.endereco_corrigido_em || '',
    description:
      [current.rua, current.bairro, current.cidade, current.estado].filter(Boolean).join(' - ') ||
      'Infração registrada',
    classificacao: current.classificacao,
    verificacao: current.verificacao,
    ativo: current.ativo ?? true,
    possivel_duplicidade: Boolean(current.possivel_duplicidade),
    duplicidade_de_id: current.duplicidade_de_id || '',
    rotulo_duplicidade: current.rotulo_duplicidade || '',
    motivo_duplicidade: current.motivo_duplicidade || '',
    resolvido: isResolved,
    status_resolucao: isResolved ? 'resolvido' : current.status_resolucao,
    foto_resolucao: isFromResolvidos ? current.fotoUrl || '' : current.foto_resolucao || '',
    descricao_resolucao: isFromResolvidos ? current.descricao || '' : current.descricao_resolucao || '',
    data_resolucao: isFromResolvidos ? current.data || '' : current.data_resolucao || ''
  };

  const others = nearbyMapIncidents.value.filter(
    (inc) => String(inc?.id || '').trim() !== targetId
  );
  return groupPanelMapIncidents([currentAsIncident, ...others]);
});

const sameSpotOtherIncidentsCount = computed(() => {
  const current = mapModalTarget.value;
  if (!current) return 0;
  const targetId = String(current.ocorrenciaId || current.id || '').trim();
  return nearbyMapIncidents.value.filter((inc) => {
    if (String(inc?.id || '').trim() === targetId) return false;
    const d = getDistanceMeters(
      current.latitude,
      current.longitude,
      Number(inc.latitude),
      Number(inc.longitude)
    );
    return Number.isFinite(d) && d <= 60;
  }).length;
});

const openMulteiLocationModalFor = async (target: any) => {
  if (!target) return;
  mapModalTarget.value = target;
  isMulteiMapModalOpen.value = true;
  isLoadingMapIncidents.value = true;
  mapIncidentsError.value = '';
  nearbyMapIncidents.value = [];
  try {
    const list = await fetchIncidentsByVisibleArea({
      center: {
        latitude: Number(target.latitude),
        longitude: Number(target.longitude)
      },
      radiusKm: 1,
      forceRefresh: true
    });
    nearbyMapIncidents.value = Array.isArray(list) ? list : [];
  } catch (err) {
    mapIncidentsError.value =
      'Não foi possível verificar ocorrências próximas neste local. Tente novamente antes de descartar duplicidade.';
    console.warn('[painel] Erro ao carregar ocorrências próximas no mapa:', err);
  } finally {
    isLoadingMapIncidents.value = false;
  }
};

const closeMulteiLocationModal = () => {
  isMulteiMapModalOpen.value = false;
  mapModalTarget.value = null;
  mapIncidentsError.value = '';
  inspectedMapIncident.value = null;
};

const multeiMapModalRef = ref<HTMLElement | null>(null);

useModalAccessibility({
  modalRef: multeiMapModalRef,
  isOpen: isMulteiMapModalOpen,
  onRequestClose: () => {
    if (inspectedMapIncident.value) {
      inspectedMapIncident.value = null;
      return 'subview';
    }
    closeMulteiLocationModal();
    return 'closed';
  }
});

const handlePanelMapMarkerClick = (incident: any) => {
  inspectedMapIncident.value = incident;
};

const announceSr = (msg: string) => {
  srAnnouncement.value = '';
  setTimeout(() => {
    srAnnouncement.value = msg;
  }, 50);
};

const isEstablishmentOnlySection = (section: PanelSection): boolean =>
  section === 'estabelecimento_fila' || section === 'estabelecimento_relatorio';

const resolveInitialSection = (role: MulteiPanelUserProfile['role']): PanelSection => {
  const queryTab = String(route.query.tab || '').trim() as PanelSection;
  if (role === 'parceria_estabelecimento') {
    return queryTab === 'estabelecimento_relatorio'
      ? 'estabelecimento_relatorio'
      : 'estabelecimento_fila';
  }
  const fallback: PanelSection = role === 'admin' ? 'ocorrencias' : 'denuncias';
  if (VALID_PANEL_SECTIONS.includes(queryTab) && !isEstablishmentOnlySection(queryTab)) {
    if (role === 'admin' || queryTab === 'denuncias' || queryTab === 'resolucoes') {
      return queryTab;
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = window.sessionStorage.getItem(SESSION_RESUME_KEY) as PanelSection | null;
      window.sessionStorage.removeItem(SESSION_RESUME_KEY);
      if (saved && VALID_PANEL_SECTIONS.includes(saved) && !isEstablishmentOnlySection(saved)) {
        if (role === 'admin' || saved === 'denuncias' || saved === 'resolucoes') {
          return saved;
        }
      }
    } catch {}
  }
  return fallback;
};

const syncSectionToUrl = (section: PanelSection, mode: 'push' | 'replace' = 'push') => {
  if (typeof window === 'undefined') return;
  if (String(route.query.tab || '') === section) return;
  const nextQuery = { ...route.query, tab: section };
  if (mode === 'push') {
    void router.push({ query: nextQuery }).catch(() => {});
  } else {
    void router.replace({ query: nextQuery }).catch(() => {});
  }
};

const switchAdminMainSection = async (section: PanelSection, options?: { syncUrl?: boolean }) => {
  const resolved: PanelSection = isEstablishmentRole.value
    ? section === 'estabelecimento_relatorio'
      ? 'estabelecimento_relatorio'
      : 'estabelecimento_fila'
    : !isAdminRole.value && section !== 'denuncias' && section !== 'resolucoes'
      ? 'denuncias'
      : isEstablishmentOnlySection(section)
        ? 'ocorrencias'
        : section;
  adminMainSection.value = resolved;
  if (resolved === 'instagram') {
    hasVisitedInstagram.value = true;
  }
  if (options?.syncUrl !== false) {
    syncSectionToUrl(resolved, 'push');
  }
  if (resolved === 'usuarios') {
    await usersTabRef.value?.ensureLoaded();
  } else if (resolved === 'estabelecimentos') {
    await establishmentsTabRef.value?.ensureLoaded();
  } else if (resolved === 'estabelecimento_fila') {
    await establishmentIncidentsTabRef.value?.ensureLoaded();
  } else if (resolved === 'estabelecimento_relatorio') {
    await establishmentReportTabRef.value?.ensureLoaded();
  } else if (resolved === 'denuncias') {
    await partnerTabRef.value?.ensureLoaded();
  } else if (resolved === 'resolucoes') {
    await resolutionsTabRef.value?.ensureLoaded();
  }
};

const openResolutionForOccurrence = async (ocorrenciaId: string) => {
  await switchAdminMainSection('resolucoes');
  await nextTick();
  await resolutionsTabRef.value?.focusIncident(ocorrenciaId);
};

provideMulteiPanelShared({
  userProfile,
  isAdminRole,
  announceSr,
  openPanelLightbox,
  openMulteiLocationModalFor,
  registerDirtyChecker,
  openResolutionForOccurrence
});

// Carga inicial após login/restauração de sessão (aguarda as abas montarem).
const loadInitialPanelData = async (role: MulteiPanelUserProfile['role']) => {
  await nextTick();
  if (role === 'parceria_estabelecimento') {
    await Promise.all([
      establishmentIncidentsTabRef.value?.refresh(),
      establishmentReportTabRef.value?.refresh({ silent: true })
    ]);
  } else if (role === 'admin') {
    await Promise.all([
      reportsTabRef.value?.refresh(),
      partnerTabRef.value?.loadStatsSummary(),
      resolutionsTabRef.value?.refresh({ silent: true }),
      establishmentsTabRef.value?.ensureLoaded()
    ]);
  } else {
    await Promise.all([partnerTabRef.value?.refresh(), resolutionsTabRef.value?.refresh({ silent: true })]);
  }
};

const resetAllTabsState = () => {
  reportsTabRef.value?.resetState();
  resolutionsTabRef.value?.resetState();
  usersTabRef.value?.resetState();
  establishmentsTabRef.value?.resetState();
  establishmentIncidentsTabRef.value?.resetState();
  establishmentReportTabRef.value?.resetState();
  partnerTabRef.value?.resetState();
};

// ---------------------------------------------------------------------------
// Fila de notificações em tempo real (agrupadas por tipo + cidade)
// ---------------------------------------------------------------------------
type LiveToastKind = 'nova_ocorrencia' | 'novo_report' | 'nova_resolucao';
type LiveToastTarget = 'ocorrencias' | 'denuncias' | 'resolucoes' | 'estabelecimento_fila';

interface LiveToastGroup {
  key: string;
  kind: LiveToastKind;
  targetSection: LiveToastTarget;
  cityLabel: string;
  count: number;
  ocorrenciaIds: string[];
  latestSubtitle: string;
  expiresAt: number;
}

const LIVE_TOAST_DURATION_MS = 15000;
const LIVE_TOAST_MAX_GROUPS = 4;
const LIVE_TOAST_ID_DEDUPE_MS = 10 * 60 * 1000;
const LIVE_TOAST_ADDR_DEDUPE_MS = 3 * 60 * 1000;

const liveToasts = ref<LiveToastGroup[]>([]);
const liveToastRegionRef = ref<HTMLElement | null>(null);
const isToastHovered = ref(false);
const isToastFocused = ref(false);
const isLiveToastPaused = computed(() => isToastHovered.value || isToastFocused.value);
let liveToastTicker: ReturnType<typeof setInterval> | null = null;
let liveToastPausedAt = 0;
// Chaves já notificadas (ocorrenciaId ou endereço) para não repetir o aviso quando o barramento ao vivo
// e o Firestore sinalizam o mesmo item.
const seenLiveToastKeys = new Map<string, number>();
// Evita notificar a própria parceria logo após ela enviar uma resolução
let suppressResolutionToastUntil = 0;

const getLiveToastTarget = (kind: LiveToastKind): LiveToastTarget => {
  if (isEstablishmentRole.value) return 'estabelecimento_fila';
  return kind === 'novo_report' ? 'ocorrencias' : kind === 'nova_resolucao' ? 'resolucoes' : 'denuncias';
};

const getLiveToastTitle = (toast: LiveToastGroup): string => {
  const where = toast.cityLabel ? ` em ${toast.cityLabel}` : '';
  if (toast.kind === 'novo_report') {
    return toast.count > 1
      ? `${toast.count} novos reportes para moderar${where}`
      : `Novo reporte para moderar${where}`;
  }
  if (toast.kind === 'nova_resolucao') {
    return toast.count > 1
      ? `${toast.count} novas resoluções de cidadãos${where}`
      : `Nova resolução de cidadão${where}`;
  }
  return toast.count > 1 ? `${toast.count} novas ocorrências${where}` : `Nova ocorrência${where}`;
};

const buildLiveCityLabel = (cidade?: string, estado?: string): string => {
  const isAdmin = isAdminRole.value;
  return [
    String(cidade || '').trim() || (!isAdmin ? userProfile.value?.cidade || '' : ''),
    String(estado || '').trim() || (!isAdmin ? userProfile.value?.estado || '' : '')
  ]
    .filter(Boolean)
    .join('/');
};

const getNaturezaLabel = (natureza?: string, category?: string): string =>
  String(natureza || '').trim().toLowerCase() === 'urbana' || category === 'mobilidadeUrbana'
    ? 'Mobilidade urbana'
    : 'Infração de trânsito';

const pruneSeenLiveToastKeys = (now: number) => {
  for (const [key, at] of seenLiveToastKeys) {
    const ttl = key.includes(':id:') ? LIVE_TOAST_ID_DEDUPE_MS : LIVE_TOAST_ADDR_DEDUPE_MS;
    if (now - at > ttl) seenLiveToastKeys.delete(key);
  }
};

/**
 * Deduplicação: pelo `ocorrenciaId` quando existe; pelo endereço (rua + cidade) apenas quando um dos dois
 * avisos não trouxe o id (o barramento ao vivo nem sempre envia), para não esconder ocorrências distintas.
 */
const registerLiveToastIfNew = (
  kind: LiveToastKind,
  ocorrenciaId?: string,
  rua?: string,
  cidade?: string
): boolean => {
  const now = Date.now();
  pruneSeenLiveToastKeys(now);
  const id = String(ocorrenciaId || '').trim();
  const ruaKey = normalizeCityKey(rua);
  const addr = ruaKey ? `${ruaKey}|${normalizeCityKey(cidade)}` : '';

  const idKey = id ? `${kind}:id:${id}` : '';
  const addrAnyKey = addr ? `${kind}:addr:${addr}` : '';
  const addrNoIdKey = addr ? `${kind}:addrnoid:${addr}` : '';

  const isDuplicate = id
    ? seenLiveToastKeys.has(idKey) || (addrNoIdKey !== '' && seenLiveToastKeys.has(addrNoIdKey))
    : addrAnyKey !== '' && seenLiveToastKeys.has(addrAnyKey);
  if (isDuplicate) return false;

  if (idKey) seenLiveToastKeys.set(idKey, now);
  if (addrAnyKey) seenLiveToastKeys.set(addrAnyKey, now);
  if (!id && addrNoIdKey) seenLiveToastKeys.set(addrNoIdKey, now);
  return true;
};

const stopLiveToastTicker = () => {
  if (liveToastTicker) {
    clearInterval(liveToastTicker);
    liveToastTicker = null;
  }
};

const ensureLiveToastTicker = () => {
  if (liveToastTicker || typeof window === 'undefined') return;
  liveToastTicker = setInterval(() => {
    if (isLiveToastPaused.value) return;
    const now = Date.now();
    if (liveToasts.value.some((t) => t.expiresAt <= now)) {
      liveToasts.value = liveToasts.value.filter((t) => t.expiresAt > now);
    }
    if (liveToasts.value.length === 0) {
      stopLiveToastTicker();
    }
  }, 1000);
};

// Pausa o tempo de exibição enquanto o mouse ou o foco estiverem sobre as notificações
watch(isLiveToastPaused, (paused) => {
  if (paused) {
    liveToastPausedAt = Date.now();
    return;
  }
  if (liveToastPausedAt) {
    const pausedFor = Date.now() - liveToastPausedAt;
    liveToasts.value.forEach((t) => {
      t.expiresAt += pausedFor;
    });
    liveToastPausedAt = 0;
  }
});

const enqueueLiveToast = (input: {
  kind: LiveToastKind;
  cityLabel: string;
  subtitle: string;
  ocorrenciaId?: string;
  rua?: string;
  cidade?: string;
}) => {
  if (!userProfile.value) return;
  if (input.kind === 'novo_report' && !isAdminRole.value) return;
  if (input.kind === 'nova_resolucao' && Date.now() < suppressResolutionToastUntil) return;
  if (!registerLiveToastIfNew(input.kind, input.ocorrenciaId, input.rua, input.cidade || input.cityLabel)) return;

  const now = Date.now();
  const key = `${input.kind}|${normalizeCityKey(input.cityLabel)}`;
  const id = String(input.ocorrenciaId || '').trim();
  const existing = liveToasts.value.find((t) => t.key === key);
  if (existing) {
    existing.count += 1;
    if (id) {
      existing.ocorrenciaIds.push(id);
      if (existing.ocorrenciaIds.length > 20) existing.ocorrenciaIds.shift();
    }
    existing.latestSubtitle = input.subtitle;
    existing.expiresAt = now + LIVE_TOAST_DURATION_MS;
  } else {
    liveToasts.value.unshift({
      key,
      kind: input.kind,
      targetSection: getLiveToastTarget(input.kind),
      cityLabel: input.cityLabel,
      count: 1,
      ocorrenciaIds: id ? [id] : [],
      latestSubtitle: input.subtitle,
      expiresAt: now + LIVE_TOAST_DURATION_MS
    });
    if (liveToasts.value.length > LIVE_TOAST_MAX_GROUPS) {
      liveToasts.value = liveToasts.value.slice(0, LIVE_TOAST_MAX_GROUPS);
    }
  }
  ensureLiveToastTicker();
};

const focusActiveModuleTab = () => {
  moduleTabRefs.get(adminMainSection.value)?.focus();
};

const dismissLiveToast = async (key: string, moveFocus = false) => {
  liveToasts.value = liveToasts.value.filter((t) => t.key !== key);
  if (liveToasts.value.length === 0) {
    stopLiveToastTicker();
    isToastHovered.value = false;
    isToastFocused.value = false;
  }
  if (!moveFocus) return;
  // O botão focado deixou de existir: leva o foco para a próxima notificação ou para a aba ativa
  await nextTick();
  const nextBtn = liveToastRegionRef.value?.querySelector<HTMLElement>('.btn-live-toast-view');
  if (nextBtn) {
    nextBtn.focus();
  } else {
    isToastFocused.value = false;
    focusActiveModuleTab();
  }
};

const dismissAllLiveToasts = () => {
  liveToasts.value = [];
  stopLiveToastTicker();
  isToastHovered.value = false;
  isToastFocused.value = false;
  liveToastPausedAt = 0;
};

const handleToastFocusOut = (event: FocusEvent) => {
  const next = event.relatedTarget as Node | null;
  if (!next || !liveToastRegionRef.value?.contains(next)) {
    isToastFocused.value = false;
  }
};

const openLiveToast = async (toast: LiveToastGroup) => {
  const latestId = toast.ocorrenciaIds[toast.ocorrenciaIds.length - 1];
  await dismissLiveToast(toast.key);
  isToastFocused.value = false;

  let section: PanelSection = isEstablishmentRole.value ? 'estabelecimento_fila' : 'denuncias';
  if (toast.targetSection === 'estabelecimento_fila' && isEstablishmentRole.value) {
    section = 'estabelecimento_fila';
    adminMainSection.value = section;
    await establishmentIncidentsTabRef.value?.focusIncident(latestId);
  } else if (toast.targetSection === 'ocorrencias' && isAdminRole.value) {
    section = 'ocorrencias';
    adminMainSection.value = section;
    await reportsTabRef.value?.focusIncident(latestId);
  } else if (toast.targetSection === 'resolucoes' && !isEstablishmentRole.value) {
    section = 'resolucoes';
    adminMainSection.value = section;
    await resolutionsTabRef.value?.focusIncident(latestId);
  } else if (!isEstablishmentRole.value) {
    adminMainSection.value = section;
    await partnerTabRef.value?.focusIncident(latestId);
  }

  await nextTick();
  if (typeof document !== 'undefined') {
    document.getElementById(`painel-tabpanel-${section}`)?.focus();
  }
};

// ---------------------------------------------------------------------------
// Tempo real via Firestore (subscribePanelChanges): só sinaliza mudanças; cada aba faz o refresh silencioso
// ---------------------------------------------------------------------------
let unsubscribePanelChanges: (() => void) | null = null;
let panelRealtimeKey = '';
let panelRealtimeSinceIso = '';

const isOnOrAfterRealtimeStart = (raw: unknown): boolean => {
  if (!panelRealtimeSinceIso) return false;
  const t = new Date(String(raw || '')).getTime();
  const since = new Date(panelRealtimeSinceIso).getTime();
  return Number.isFinite(t) && Number.isFinite(since) && t >= since;
};

const handlePanelChange = (evt: PanelChangeEvent) => {
  if (!userProfile.value || !evt) return;
  const isAdmin = isAdminRole.value;
  const isEstab = isEstablishmentRole.value;

  if (isEstab) {
    if (evt.collection === 'ocorrencias') {
      establishmentIncidentsTabRef.value?.scheduleSilentRefresh();
      establishmentReportTabRef.value?.scheduleSilentRefresh();
    }
    if (evt.type !== 'added') return;
    const d = evt.data || {};
    if (!isOnOrAfterRealtimeStart(d.data || d.timestamp)) return;
    const addressPart = [d.rua, d.bairro].filter(Boolean).join(' - ');
    const pisoPart = typeof d.estabelecimento_piso === 'string' ? d.estabelecimento_piso.trim() : '';
    enqueueLiveToast({
      kind: 'nova_ocorrencia',
      cityLabel: userProfile.value.estabelecimentoNome || 'seu estabelecimento',
      subtitle: [getNaturezaLabel(d.natureza), pisoPart, addressPart].filter(Boolean).join(' • '),
      ocorrenciaId: evt.id,
      rua: typeof d.rua === 'string' ? d.rua : '',
      cidade: typeof d.cidade === 'string' ? d.cidade : ''
    });
    return;
  }

  if (evt.collection === 'ocorrencias') {
    partnerTabRef.value?.scheduleSilentRefresh();
  } else if (evt.collection === 'reportadas') {
    if (isAdmin) reportsTabRef.value?.scheduleSilentRefresh();
    partnerTabRef.value?.scheduleSilentRefresh();
  } else if (evt.collection === 'resolvidos') {
    resolutionsTabRef.value?.scheduleSilentRefresh();
    partnerTabRef.value?.scheduleSilentRefresh();
  }

  if (evt.type === 'removed') return;
  const d = evt.data || {};
  const cidade = typeof d.cidade === 'string' ? d.cidade : '';
  const estado = typeof d.estado === 'string' ? d.estado : '';
  const rua = typeof d.rua === 'string' ? d.rua : '';
  const bairro = typeof d.bairro === 'string' ? d.bairro : '';
  const addressPart = [rua, bairro].filter(Boolean).join(' - ');

  if (evt.collection === 'ocorrencias') {
    // Só ocorrências realmente novas (a consulta por data de revisão também pode trazer ocorrências antigas)
    if (evt.type !== 'added' || !isOnOrAfterRealtimeStart(d.data || d.timestamp)) return;
    enqueueLiveToast({
      kind: 'nova_ocorrencia',
      cityLabel: buildLiveCityLabel(cidade, estado),
      subtitle: [getNaturezaLabel(d.natureza), addressPart].filter(Boolean).join(' • '),
      ocorrenciaId: evt.id,
      rua,
      cidade
    });
  } else if (evt.collection === 'reportadas') {
    if (!isAdmin || d.resultado_revisao) return;
    if (!isOnOrAfterRealtimeStart(d.ultima_data_report || d.data)) return;
    enqueueLiveToast({
      kind: 'novo_report',
      cityLabel: buildLiveCityLabel(cidade, estado),
      subtitle: addressPart,
      ocorrenciaId: String(d.ocorrenciaId || evt.id),
      rua,
      cidade
    });
  } else if (evt.collection === 'resolvidos') {
    if (evt.type !== 'added' || !isOnOrAfterRealtimeStart(d.data)) return;
    enqueueLiveToast({
      kind: 'nova_resolucao',
      cityLabel: buildLiveCityLabel(cidade, estado),
      subtitle: addressPart,
      ocorrenciaId: String(d.ocorrenciaId || evt.id),
      rua,
      cidade
    });
  }
};

const stopPanelRealtime = () => {
  if (unsubscribePanelChanges) {
    try {
      unsubscribePanelChanges();
    } catch {}
  }
  unsubscribePanelChanges = null;
  panelRealtimeKey = '';
  isRealtimeSubscribed.value = false;
};

const startPanelRealtime = (profile: MulteiPanelUserProfile | null) => {
  if (typeof window === 'undefined') return;
  if (!profile) {
    stopPanelRealtime();
    realtimeFailed.value = false;
    return;
  }
  const role: 'admin' | 'parceria' | 'parceria_estabelecimento' =
    profile.role === 'admin'
      ? 'admin'
      : profile.role === 'parceria_estabelecimento'
        ? 'parceria_estabelecimento'
        : 'parceria';
  const cidadeKey = role === 'parceria' ? normalizeCityKey(profile.cidade) : '';
  const estabelecimentoId = role === 'parceria_estabelecimento' ? String(profile.estabelecimentoId || '').trim() : '';
  const key = `${profile.uid}|${role}|${cidadeKey}|${estabelecimentoId}`;
  if (unsubscribePanelChanges && key === panelRealtimeKey) return;

  stopPanelRealtime();
  panelRealtimeSinceIso = new Date().toISOString();
  panelRealtimeKey = key;
  realtimeFailed.value = false;
  try {
    unsubscribePanelChanges = subscribePanelChanges(
      {
        role,
        cidadeKey: cidadeKey || undefined,
        estabelecimentoId: estabelecimentoId || undefined,
        sinceIso: panelRealtimeSinceIso
      },
      handlePanelChange
    );
    isRealtimeSubscribed.value = Boolean(unsubscribePanelChanges);
  } catch {
    unsubscribePanelChanges = null;
    panelRealtimeKey = '';
    isRealtimeSubscribed.value = false;
    realtimeFailed.value = true;
  }
};

const resetPanelLiveState = () => {
  stopPanelRealtime();
  dismissAllLiveToasts();
  seenLiveToastKeys.clear();
};

const handlePartnerResolutionSubmitted = (incident?: any) => {
  suppressResolutionToastUntil = Date.now() + 15000;
  void resolutionsTabRef.value?.refresh({ silent: true });
  // "Me avise quando resolver": dispara em segundo plano e informa o desfecho real ao operador (F4)
  if (incident?.id && incident.natureza === 'urbana') {
    void triggerResolutionAlerts(
      {
        ocorrenciaId: String(incident.id),
        photoUrl: incident.fotoUrl || incident.maskedImageUrl || '',
        resolvedPhotoUrl: incident.foto_resolucao || '',
        descricao: incident.descricao || '',
        rua: incident.rua,
        bairro: incident.bairro,
        cidade: incident.cidade,
        estado: incident.estado,
        latitude: Number(incident.latitude),
        longitude: Number(incident.longitude),
        timestamp: incident.timestamp || incident.data
      },
      'declaracao'
    ).then((result) => {
      showAlertDispatchFeedback(formatResolutionAlertFeedback(result, 'Correção publicada no mapa'));
    });
  }
};

const handleResolutionReviewed = (payload: {
  updated: ResolvedIncidentPanelItem;
  decision: ResolutionReviewDecision;
  reviewerLabel: string;
}) => {
  // Sincroniza a lista de denúncias caso já tenha sido carregada nesta sessão
  partnerTabRef.value?.applyResolutionReview(payload);
  // Correção de cidadão confirmada → avisa quem pediu para acompanhar e reporta o desfecho (F3)
  const upd = payload.updated;
  if (payload.decision === 'procedente' && upd?.ocorrenciaId && (upd.natureza || 'urbana') === 'urbana') {
    void triggerResolutionAlerts(
      {
        ocorrenciaId: upd.ocorrenciaId,
        photoUrl: upd.ocorrenciaFotoUrl || '',
        resolvedPhotoUrl: upd.fotoUrl || '',
        descricao: upd.ocorrenciaDescricao || '',
        rua: upd.rua,
        bairro: upd.bairro,
        cidade: upd.cidade,
        estado: upd.estado,
        latitude: Number(upd.latitude),
        longitude: Number(upd.longitude),
        timestamp: upd.ocorrenciaData
      },
      'confirmacao'
    ).then((result) => {
      showAlertDispatchFeedback(formatResolutionAlertFeedback(result, 'Correção confirmada no mapa'));
    });
  }
};

const handleOwnProfileRefreshed = async (refreshed: MulteiPanelUserProfile) => {
  userProfile.value = refreshed;
  startPanelRealtime(refreshed);
  if (refreshed.role !== 'admin') {
    partnerTabRef.value?.clearFilters();
    resolutionsTabRef.value?.clearFilters();
    adminMainSection.value = 'denuncias';
  }
  await Promise.all([partnerTabRef.value?.refresh(), resolutionsTabRef.value?.refresh()]);
};

const handleLogin = async () => {
  loginError.value = '';
  loginErrorField.value = '';

  const trimmedEmail = loginEmail.value.trim();
  if (!trimmedEmail) {
    loginError.value = 'Por favor, preencha o seu e-mail de acesso.';
    loginErrorField.value = 'email';
    emailInputRef.value?.focus();
    return;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(trimmedEmail)) {
    loginError.value = 'Por favor, insira um endereço de e-mail válido (exemplo: seu.email@orgao.gov.br).';
    loginErrorField.value = 'email';
    emailInputRef.value?.focus();
    return;
  }

  if (!loginPassword.value) {
    loginError.value = 'Por favor, digite a sua senha.';
    loginErrorField.value = 'password';
    passwordInputRef.value?.focus();
    return;
  }

  isLoggingIn.value = true;
  try {
    const profile = await signInMulteiPanel(trimmedEmail, loginPassword.value);
    userProfile.value = profile;
    loginPassword.value = '';
    resetForgotPasswordState();
    announceSr('Login realizado com sucesso.');
    const initialSection = resolveInitialSection(profile.role);
    adminMainSection.value = initialSection;
    if (initialSection === 'instagram') hasVisitedInstagram.value = true;
    syncSectionToUrl(initialSection, 'replace');
    markSessionStarted(true);
    startPanelRealtime(profile);
    await loadInitialPanelData(profile.role);
    if (initialSection === 'usuarios') await usersTabRef.value?.ensureLoaded();
  } catch (err: any) {
    const rawError = `${err?.code || ''} ${err?.message || ''}`.toLowerCase();
    if (
      rawError.includes('invalid-credential') ||
      rawError.includes('invalid-login-credentials') ||
      rawError.includes('wrong-password') ||
      rawError.includes('user-not-found')
    ) {
      loginError.value = 'E-mail ou senha incorretos. Verifique suas credenciais e tente novamente.';
      loginErrorField.value = 'both';
    } else if (rawError.includes('password-does-not-meet-requirements')) {
      // Política de senha do Firebase com "forçar atualização no login": a senha atual é antiga/fraca
      loginError.value =
        'Por segurança, sua senha precisa ser atualizada: use pelo menos 6 caracteres, com letra maiúscula, letra minúscula, número e caractere especial. Abrimos abaixo a opção de criar uma nova senha por e-mail.';
      loginErrorField.value = 'password';
      forgotEmail.value = loginEmail.value.trim();
      if (!showForgotPassword.value) {
        await openForgotPassword();
      }
    } else if (rawError.includes('invalid-email')) {
      loginError.value = 'O formato do e-mail informado é inválido. Verifique e tente novamente.';
      loginErrorField.value = 'email';
    } else if (rawError.includes('missing-password')) {
      loginError.value = 'Por favor, digite a sua senha.';
      loginErrorField.value = 'password';
    } else if (rawError.includes('missing-email')) {
      loginError.value = 'Por favor, preencha o seu e-mail de acesso.';
      loginErrorField.value = 'email';
    } else if (rawError.includes('panel/profile-unavailable')) {
      loginError.value =
        'Não foi possível validar suas permissões de acesso no momento. Aguarde alguns instantes e tente fazer login novamente.';
    } else if (rawError.includes('panel/no-access')) {
      loginError.value =
        'Seu acesso ao painel não está cadastrado ou foi removido. Entre em contato com a Vale PcD.';
      loginErrorField.value = 'both';
    } else if (rawError.includes('user-disabled')) {
      loginError.value = 'Esta conta de usuário foi desativada pelo administrador.';
      loginErrorField.value = 'both';
    } else if (rawError.includes('too-many-requests')) {
      loginError.value = 'Muitas tentativas seguidas. Por segurança, aguarde alguns instantes e tente novamente.';
      loginErrorField.value = 'both';
    } else if (rawError.includes('network-request-failed')) {
      loginError.value = 'Falha de conexão com a internet. Verifique sua rede e tente novamente.';
    } else if (
      rawError.includes('operation-not-allowed') ||
      rawError.includes('configuration-not-found')
    ) {
      loginError.value = 'O acesso ao painel está temporariamente indisponível. Tente novamente mais tarde.';
    } else {
      loginError.value = 'Não foi possível realizar o login. Verifique suas credenciais e tente novamente.';
      loginErrorField.value = 'both';
    }
  } finally {
    isLoggingIn.value = false;
  }
};

const markSessionStarted = (force = false) => {
  if (typeof window === 'undefined') return;
  try {
    if (force || !window.sessionStorage.getItem(SESSION_STARTED_KEY)) {
      window.sessionStorage.setItem(SESSION_STARTED_KEY, String(Date.now()));
    }
  } catch {}
  showSessionExpiryWarning.value = false;
};

const checkSessionExpiryWarning = () => {
  if (!userProfile.value || typeof window === 'undefined') {
    showSessionExpiryWarning.value = false;
    return;
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_STARTED_KEY);
    const startedAt = Number.parseInt(raw || '', 10);
    if (!Number.isFinite(startedAt)) return;
    const remaining = SESSION_DURATION_MS - (Date.now() - startedAt);
    showSessionExpiryWarning.value = remaining > 0 && remaining <= SESSION_WARN_BEFORE_MS;
  } catch {}
};

const extendSessionWindow = async () => {
  markSessionStarted(true);
  announceSr('Sessão renovada neste dispositivo.');
};

const requestLogout = async () => {
  logoutError.value = '';
  if (hasAnyUnsavedWork()) {
    isConfirmingLogout.value = true;
    await nextTick();
    logoutCancelBtnRef.value?.focus();
    return;
  }
  await handleLogout();
};

const cancelLogoutConfirm = () => {
  isConfirmingLogout.value = false;
};

const handleLogout = async () => {
  if (isLoggingOut.value) return;
  isLoggingOut.value = true;
  logoutError.value = '';
  try {
    resetPanelLiveState();
    await signOutMulteiPanel();
    isConfirmingLogout.value = false;
    showSessionExpiryWarning.value = false;
    hasVisitedInstagram.value = false;
    alertDispatchFeedback.value = null;
    try {
      window.sessionStorage.removeItem(SESSION_STARTED_KEY);
      window.sessionStorage.removeItem(SESSION_RESUME_KEY);
    } catch {}
    userProfile.value = null;
    resetAllTabsState();
  } catch {
    logoutError.value = 'Não foi possível encerrar a sessão agora. Verifique sua conexão e tente novamente.';
  } finally {
    isLoggingOut.value = false;
  }
};

const handleOnlineStatusChange = () => {
  if (typeof navigator === 'undefined') return;
  isBrowserOnline.value = navigator.onLine !== false;
  if (isBrowserOnline.value && userProfile.value && !isRealtimeSubscribed.value) {
    startPanelRealtime(userProfile.value);
  }
};

const handleGlobalPanelKeydown = (event: KeyboardEvent) => {
  if (isLightboxOpen.value) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepLightbox(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepLightbox(1);
    }
    return;
  }

  if (!userProfile.value || isMulteiMapModalOpen.value || isHelpDrawerOpen.value || inspectedMapIncident.value) {
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  const target = event.target as HTMLElement | null;
  const tag = (target?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
    return;
  }

  const activeRef: any =
    adminMainSection.value === 'ocorrencias'
      ? reportsTabRef.value
      : adminMainSection.value === 'denuncias'
        ? partnerTabRef.value
        : adminMainSection.value === 'resolucoes'
          ? resolutionsTabRef.value
          : adminMainSection.value === 'usuarios'
            ? usersTabRef.value
            : null;
  if (!activeRef) return;

  if (event.key === '/') {
    if (typeof activeRef.focusSearch === 'function') {
      event.preventDefault();
      activeRef.focusSearch();
    }
  } else if (event.key === 'j' || event.key === 'J') {
    if (typeof activeRef.selectAdjacent === 'function') {
      event.preventDefault();
      activeRef.selectAdjacent(1);
    }
  } else if (event.key === 'k' || event.key === 'K') {
    if (typeof activeRef.selectAdjacent === 'function') {
      event.preventDefault();
      activeRef.selectAdjacent(-1);
    }
  } else if (event.key === 'n' || event.key === 'N') {
    if (typeof activeRef.selectNextPending === 'function') {
      event.preventDefault();
      activeRef.selectNextPending();
    }
  }
};

const handleDevQuickLogin = async (email: string) => {
  if (!isFirebaseMockEnabled() || isLoggingIn.value) return;
  loginEmail.value = email;
  loginPassword.value = 'mock-bh-dev';
  await handleLogin();
};

const handleResetBhMocks = async () => {
  if (!isFirebaseMockEnabled()) return;
  const freshStats = resetFirebaseMockStore();
  partnerTabRef.value?.setStatsTotalGeral(freshStats.totalGeral);
  partnerTabRef.value?.setStatsResolvidos?.(freshStats.resolvidos);
  reportsTabRef.value?.clearSelection();
  resolutionsTabRef.value?.clearSelection();
  partnerTabRef.value?.clearSelection();
  if (userProfile.value?.role === 'parceria_estabelecimento') {
    await Promise.all([
      establishmentIncidentsTabRef.value?.refresh(),
      establishmentReportTabRef.value?.refresh()
    ]);
  } else if (userProfile.value?.role === 'admin') {
    await Promise.all([
      reportsTabRef.value?.refresh(),
      partnerTabRef.value?.refresh({ silent: true }),
      resolutionsTabRef.value?.refresh({ silent: true }),
      establishmentsTabRef.value?.refresh(),
      usersTabRef.value?.refresh()
    ]);
  } else if (userProfile.value) {
    await Promise.all([partnerTabRef.value?.refresh(), resolutionsTabRef.value?.refresh({ silent: true })]);
  }
  announceSr('Mocks de Belo Horizonte restaurados ao estado inicial.');
};

const doesLiveEventMatchPartnerCity = (evt: MulteiLiveDeltaEvent): boolean => {
  if (!userProfile.value) return false;
  if (userProfile.value.role === 'admin') return true;

  const partnerCity = normalizeSearchText(userProfile.value.cidade || '');
  const partnerUf = (normalizeState(userProfile.value.estado || '') || userProfile.value.estado || '')
    .trim()
    .toUpperCase();

  const eventCity = normalizeSearchText(evt.cidade || '');
  const eventUf = (normalizeState(evt.estado || '') || evt.estado || '')
    .trim()
    .toUpperCase();

  if (partnerCity && eventCity && partnerCity !== eventCity) {
    return false;
  }
  if (partnerUf && eventUf && partnerUf !== eventUf) {
    return false;
  }
  return true;
};

let panelAdSuppressionObserver: MutationObserver | null = null;

const suppressPanelAds = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const htmlEl = document.documentElement;
  const bodyEl = document.body;

  if (htmlEl && !htmlEl.classList.contains('ads-suppressed')) {
    htmlEl.classList.add('ads-suppressed');
  }
  if (bodyEl && !bodyEl.classList.contains('ads-suppressed')) {
    bodyEl.classList.add('ads-suppressed');
  }

  if (bodyEl) {
    if (bodyEl.style.paddingBottom && bodyEl.style.paddingBottom !== '0px') {
      bodyEl.style.paddingBottom = '0px';
    }
    if (bodyEl.style.paddingTop && bodyEl.style.paddingTop !== '0px') {
      bodyEl.style.paddingTop = '0px';
    }
  }

  const adNodes = document.querySelectorAll(
    'ins.adsbygoogle, .adsbygoogle, .adsbygoogle-noablate, .google-auto-placed, [data-anchor-status], [data-ad-status], [data-vignette-loaded], div[id^="google_ads_iframe"], iframe[id^="aswift_"], div[id^="aswift_"]'
  );
  adNodes.forEach((node) => {
    const container =
      node.closest('ins.adsbygoogle, .adsbygoogle-noablate, .google-auto-placed, [data-anchor-status]') || node;
    if (container instanceof HTMLElement) {
      container.remove();
    }
  });
};

watch(adminMainSection, () => {
  suppressPanelAds();
});

watch(
  () => route.query.tab,
  (rawTab) => {
    if (!userProfile.value) return;
    const candidate = String(rawTab || '').trim() as PanelSection;
    if (!VALID_PANEL_SECTIONS.includes(candidate) || candidate === adminMainSection.value) return;
    void switchAdminMainSection(candidate, { syncUrl: false });
  }
);

onMounted(() => {
  isDevMockMode.value = isFirebaseMockEnabled();
  isBrowserOnline.value = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  window.addEventListener('online', handleOnlineStatusChange);
  window.addEventListener('offline', handleOnlineStatusChange);
  window.addEventListener('keydown', handleGlobalPanelKeydown);
  sessionExpiryTimer = setInterval(checkSessionExpiryWarning, 60 * 1000);
  suppressPanelAds();

  if (typeof MutationObserver !== 'undefined' && document.body) {
    panelAdSuppressionObserver = new MutationObserver((mutations) => {
      const hasAddedNodes = mutations.some((m) => m.addedNodes && m.addedNodes.length > 0);
      if (hasAddedNodes) {
        suppressPanelAds();
      }
    });
    panelAdSuppressionObserver.observe(document.body, {
      childList: true,
      subtree: false
    });
  }

  unsubscribeAuth = subscribeToMulteiPanelAuth(
    async (profile) => {
      const wasAlreadyLoggedIn = Boolean(
        userProfile.value && profile && userProfile.value.uid === profile.uid
      );
      userProfile.value = profile;
      isCheckingAuth.value = false;
      // Idempotente: (re)inicia o tempo real do Firestore na restauração de sessão ou troca de perfil
      if (profile) {
        startPanelRealtime(profile);
      }
      if (wasAlreadyLoggedIn) {
        return;
      }
      if (profile) {
        const initialSection = resolveInitialSection(profile.role);
        adminMainSection.value = initialSection;
        if (initialSection === 'instagram') hasVisitedInstagram.value = true;
        syncSectionToUrl(initialSection, 'replace');
        markSessionStarted(false);
        await loadInitialPanelData(profile.role);
        if (initialSection === 'usuarios') {
          await usersTabRef.value?.ensureLoaded();
        }
      } else {
        resetPanelLiveState();
        resetAllTabsState();
      }
    },
    () => {
      try {
        window.sessionStorage.setItem(SESSION_RESUME_KEY, adminMainSection.value);
        window.sessionStorage.removeItem(SESSION_STARTED_KEY);
      } catch {}
      showSessionExpiryWarning.value = false;
      resetPanelLiveState();
      resetAllTabsState();
      loginError.value = 'Sua sessão de 24 horas expirou. Faça login novamente para retomar de onde parou.';
      announceSr(loginError.value);
    }
  );

  // Listener em tempo real (SSE + Poll + BroadcastChannel, igual ao contador ao vivo de /multei/sobre)
  // para atualizar automaticamente novos reports, denúncias e resoluções sem precisar clicar em "Atualizar",
  // e notificar o parceiro quando uma nova ocorrência acontece na sua cidade cadastrada.
  // Complementa o tempo real do Firestore (subscribePanelChanges); os avisos são deduplicados por ocorrência.
  unsubscribeLiveEvents = subscribeToMulteiLiveEvents((evt) => {
    if (!userProfile.value) return;

    const isAdmin = userProfile.value.role === 'admin';
    const isEstab = userProfile.value.role === 'parceria_estabelecimento';

    if (isEstab) {
      const myEstId = String(userProfile.value.estabelecimentoId || '').trim();
      if (!myEstId || String(evt.estabelecimentoId || '').trim() !== myEstId) {
        return;
      }
      establishmentIncidentsTabRef.value?.scheduleSilentRefresh();
      establishmentReportTabRef.value?.scheduleSilentRefresh();
      if (
        evt.delta === 1 &&
        (evt.category === 'infracoesTransito' || evt.category === 'mobilidadeUrbana')
      ) {
        const addressPart = [evt.rua, evt.bairro].filter(Boolean).join(' - ');
        enqueueLiveToast({
          kind: 'nova_ocorrencia',
          cityLabel: userProfile.value.estabelecimentoNome || 'seu estabelecimento',
          subtitle: [getNaturezaLabel(evt.natureza, evt.category), evt.piso, addressPart]
            .filter(Boolean)
            .join(' • '),
          ocorrenciaId: evt.ocorrenciaId,
          rua: evt.rua,
          cidade: evt.cidade
        });
      }
      return;
    }

    const matchesCity = doesLiveEventMatchPartnerCity(evt);

    if (isAdmin && (evt.category === 'reportadas' || evt.delta === -1)) {
      reportsTabRef.value?.scheduleSilentRefresh();
    }

    if (!matchesCity) {
      return;
    }

    if (evt.category === 'resolvidos' || evt.action === 'nova_resolucao') {
      resolutionsTabRef.value?.scheduleSilentRefresh();
    }

    if (isAdmin && (evt.category === 'infracoesTransito' || evt.category === 'mobilidadeUrbana')) {
      partnerTabRef.value?.applyLiveStatsDelta(evt.delta);
    }

    if (
      evt.category === 'infracoesTransito' ||
      evt.category === 'mobilidadeUrbana' ||
      evt.category === 'resolvidos' ||
      evt.category === 'denunciasPainel' ||
      evt.category === 'reportadas'
    ) {
      partnerTabRef.value?.scheduleSilentRefresh();
    }

    // Notificação visual (fila agrupada) para novas ocorrências, resoluções ou reportes
    const addressPart = [evt.rua, evt.bairro].filter(Boolean).join(' - ');
    if (
      evt.delta === 1 &&
      (evt.category === 'infracoesTransito' || evt.category === 'mobilidadeUrbana')
    ) {
      enqueueLiveToast({
        kind: 'nova_ocorrencia',
        cityLabel: buildLiveCityLabel(evt.cidade, evt.estado),
        subtitle: [getNaturezaLabel(evt.natureza, evt.category), addressPart].filter(Boolean).join(' • '),
        ocorrenciaId: evt.ocorrenciaId,
        rua: evt.rua,
        cidade: evt.cidade
      });
    } else if (evt.delta === 1 && evt.category === 'resolvidos' && evt.action === 'nova_resolucao') {
      enqueueLiveToast({
        kind: 'nova_resolucao',
        cityLabel: buildLiveCityLabel(evt.cidade, evt.estado),
        subtitle: addressPart,
        ocorrenciaId: evt.ocorrenciaId,
        rua: evt.rua,
        cidade: evt.cidade
      });
    } else if (isAdmin && evt.delta === 1 && evt.category === 'reportadas' && evt.action === 'novo_report') {
      enqueueLiveToast({
        kind: 'novo_report',
        cityLabel: [evt.cidade, evt.estado].filter(Boolean).join('/'),
        subtitle: addressPart,
        ocorrenciaId: evt.ocorrenciaId,
        rua: evt.rua,
        cidade: evt.cidade
      });
    }
  });
});

onBeforeUnmount(() => {
  if (panelAdSuppressionObserver) {
    panelAdSuppressionObserver.disconnect();
    panelAdSuppressionObserver = null;
  }
  if (typeof document !== 'undefined') {
    document.documentElement?.classList.remove('ads-suppressed');
    document.body?.classList.remove('ads-suppressed');
  }
  if (typeof unsubscribeAuth === 'function') {
    unsubscribeAuth();
  }
  if (typeof unsubscribeLiveEvents === 'function') {
    unsubscribeLiveEvents();
  }
  window.removeEventListener('online', handleOnlineStatusChange);
  window.removeEventListener('offline', handleOnlineStatusChange);
  window.removeEventListener('keydown', handleGlobalPanelKeydown);
  if (sessionExpiryTimer) {
    clearInterval(sessionExpiryTimer);
    sessionExpiryTimer = null;
  }
  if (alertFeedbackTimer) {
    clearTimeout(alertFeedbackTimer);
    alertFeedbackTimer = null;
  }
  stopPanelRealtime();
  stopLiveToastTicker();
});
</script>

<style src="../../assets/css/multei-panel.css"></style>

<style scoped>
.painel-page {
  color-scheme: light;
  --pp-text-primary: #0f172a;
  --pp-text-secondary: #475569;
  --pp-text-placeholder: #5b697c;
  --pp-surface: #ffffff;
  --pp-surface-alt: #f8fafc;
  --pp-surface-hover: #e2e8f0;
  --pp-surface-disabled: #e2e8f0;
  --pp-border: #cbd5e1;
  --pp-border-strong: #64748b;
  --pp-border-input: #64748b;
  --pp-accent: #86007d;
  --pp-accent-hover: #6a0063;
  --pp-accent-ink: #7a0072;
  --pp-accent-text: #ffffff;
  --pp-selected-bg: #fdf2fc;
  --pp-selected-border: #c06cb9;
  --pp-tab-badge-bg: #e2e8f0;
  --pp-tab-badge-active-bg: rgba(255, 255, 255, 0.22);
  --pp-skeleton-bg: #e2e8f0;
  --pp-btn-radius: 10px;

  --pp-z-corner: 6;
  --pp-z-toast: 8000;
  --pp-z-drawer: 9000;
  --pp-z-modal-ig: 9200;
  --pp-z-modal-map: 9500;
  --pp-z-lightbox: 9999;
  --pp-z-skip: 999999;

  --pp-green-bg: #ecfdf5;
  --pp-green-border: #34d399;
  --pp-green-text: #065f46;

  --pp-red-bg: #fef2f2;
  --pp-red-border: #f87171;
  --pp-red-text: #991b1b;

  /* Ação destrutiva sólida (texto branco: contraste 6.47:1 AA+ nos dois temas) */
  --pp-danger-border: #b91c1c;
  --pp-danger-solid: #b91c1c;
  --pp-danger-solid-hover: #991b1b;
  --pp-danger-solid-text: #ffffff;

  --pp-amber-bg: #fffbeb;
  --pp-amber-border: #f59e0b;
  --pp-amber-text: #78350f;

  --pp-select-chevron: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%230f172a' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 7.5L10 12.5L15 7.5'/%3E%3C/svg%3E");

  position: relative;
  width: 100%;
  max-width: 1440px;
  min-width: 0;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 4rem;
  box-sizing: border-box;
  overflow-x: clip;
}

.painel-page.theme-dark,
:global([data-theme="dark"] .painel-page) {
  color-scheme: dark;
  --pp-text-primary: #f8fafc;
  --pp-text-secondary: #cbd5e1;
  --pp-text-placeholder: #94a3b8;
  --pp-surface: #131c2e;
  --pp-surface-alt: #1a253a;
  --pp-surface-hover: #263552;
  --pp-surface-disabled: #0f172a;
  --pp-border: #334155;
  --pp-border-strong: #94a3b8;
  --pp-border-input: #64748b;
  --pp-accent: #a21caf;
  --pp-accent-hover: #86198f;
  --pp-accent-ink: #f5b8f0;
  --pp-accent-text: #ffffff;
  --pp-selected-bg: #2e1035;
  --pp-selected-border: #c026d3;
  --pp-tab-badge-bg: #24324c;
  --pp-tab-badge-active-bg: rgba(255, 255, 255, 0.22);
  --pp-skeleton-bg: #24324c;

  --pp-green-bg: #052e23;
  --pp-green-border: #10b981;
  --pp-green-text: #a7f3d0;

  --pp-red-bg: #2d0c0e;
  --pp-red-border: #f87171;
  --pp-red-text: #fecaca;

  --pp-danger-border: #f87171;
  --pp-danger-solid: #b91c1c;
  --pp-danger-solid-hover: #991b1b;
  --pp-danger-solid-text: #ffffff;

  --pp-amber-bg: #2c1a05;
  --pp-amber-border: #f59e0b;
  --pp-amber-text: #fde68a;

  --pp-select-chevron: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%23f8fafc' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 7.5L10 12.5L15 7.5'/%3E%3C/svg%3E");
}

/* Barra Superior */
.top-nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  margin-bottom: 1.25rem;
  min-width: 0;
  max-width: 100%;
}

.top-nav-brand-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  min-width: 0;
  max-width: 100%;
}

.panel-brand-mark {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding-right: 0.75rem;
  border-right: 1px solid var(--pp-border);
}

.panel-brand-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  flex-shrink: 0;
}

.panel-brand-title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--pp-text-primary);
  white-space: nowrap;
}

.top-nav-left {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.btn-back-multei {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  min-height: 38px;
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-weight: 600;
  font-size: 0.85rem;
  padding: 0.45rem 0.9rem;
  border-radius: var(--pp-btn-radius);
  text-decoration: none;
  border: 1px solid var(--pp-border);
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.btn-back-multei:hover {
  background: var(--pp-surface-hover);
  border-color: var(--pp-border-strong);
}

/* F38: raio 14px para não deformar em cápsula ao quebrar em várias linhas */
.user-session-bar {
  display: flex;
  align-items: center;
  gap: 0.5rem 0.65rem;
  flex-wrap: wrap;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  padding: 0.4rem 0.7rem;
  border-radius: 14px;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}

.live-monitor-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.live-monitor-badge.is-offline,
.live-monitor-badge.is-reconnecting,
.live-monitor-badge.is-mock {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border-color: var(--pp-amber-border);
}

.live-monitor-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--pp-green-border);
  animation: liveDotPulse 2s ease-in-out infinite;
}

.live-monitor-badge.is-offline .live-monitor-dot,
.live-monitor-badge.is-mock .live-monitor-dot {
  background: var(--pp-amber-border);
  animation: none;
}

.live-monitor-badge.is-reconnecting .live-monitor-dot {
  background: var(--pp-amber-border);
}

@keyframes liveDotPulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.45;
    transform: scale(0.88);
  }
}

.btn-session-help {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 34px;
  padding: 0.3rem 0.65rem;
  border-radius: var(--pp-btn-radius);
  border: 1px solid transparent;
  background: transparent;
  color: var(--pp-text-primary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-session-help:hover {
  background: var(--pp-surface-hover);
}

/* F37: botão Sair neutro e discreto */
.btn-logout {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 34px;
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  border: 1px solid var(--pp-border);
  font-weight: 600;
  font-size: 0.82rem;
  padding: 0.3rem 0.75rem;
  border-radius: var(--pp-btn-radius);
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-logout:hover:not(:disabled) {
  background: var(--pp-surface-hover);
  border-color: var(--pp-border-strong);
}

.btn-logout:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* Banners inline de sessão / e-mails */
.session-inline-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.65rem 1rem;
  padding: 0.78rem 1rem;
  margin-bottom: 1rem;
  border-radius: 12px;
  font-size: 0.86rem;
  font-weight: 500;
  border: 1px solid var(--pp-border);
}

.session-inline-banner.is-warning {
  background: var(--pp-amber-bg);
  border-color: var(--pp-amber-border);
  color: var(--pp-amber-text);
}

.session-inline-banner.is-error {
  background: var(--pp-red-bg);
  border-color: var(--pp-red-border);
  color: var(--pp-red-text);
}

.session-inline-banner.is-success {
  background: var(--pp-green-bg);
  border-color: var(--pp-green-border);
  color: var(--pp-green-text);
}

.session-inline-banner-copy {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex: 1 1 260px;
}

.session-inline-banner-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.btn-session-inline-secondary,
.btn-session-inline-danger {
  min-height: 36px;
  padding: 0.38rem 0.85rem;
  border-radius: var(--pp-btn-radius);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-session-inline-secondary {
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  border: 1px solid var(--pp-border-strong);
}

.btn-session-inline-secondary:hover {
  background: var(--pp-surface-hover);
}

.btn-session-inline-danger {
  background: var(--pp-danger-solid);
  color: var(--pp-danger-solid-text);
  border: 1px solid var(--pp-danger-solid);
}

.btn-session-inline-danger:hover {
  background: var(--pp-danger-solid-hover);
}

/* F20: Fila de notificações fixa no canto inferior direito (não empurra o conteúdo) */
.live-toast-region {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  z-index: var(--pp-z-toast);
  width: min(420px, calc(100vw - 2rem));
  pointer-events: none;
}

.live-toast-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.live-panel-toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  background: var(--pp-surface);
  border: 1.5px solid var(--pp-selected-border);
  border-radius: 14px;
  padding: 0.8rem 0.95rem;
  box-shadow: 0 14px 32px -8px rgba(15, 23, 42, 0.28);
}

.live-panel-toast-body {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  min-width: 0;
  flex: 1 1 auto;
}

.live-panel-toast-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--pp-selected-bg);
  color: var(--pp-accent-ink);
  flex-shrink: 0;
}

.live-panel-toast-texts {
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
  min-width: 0;
}

.live-panel-toast-title {
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--pp-text-primary);
  line-height: 1.3;
}

.live-panel-toast-subtitle {
  font-size: 0.78rem;
  font-weight: 400;
  color: var(--pp-text-secondary);
  line-height: 1.35;
}

.live-panel-toast-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
}

.btn-live-toast-view {
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  border: 1px solid var(--pp-accent);
  font-weight: 600;
  font-size: 0.8rem;
  min-height: 36px;
  padding: 0.35rem 0.8rem;
  border-radius: var(--pp-btn-radius);
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-live-toast-view:hover {
  background: var(--pp-accent-hover);
  border-color: var(--pp-accent-hover);
}

.btn-live-toast-dismiss {
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  border: 1px solid var(--pp-border);
  min-width: 36px;
  min-height: 36px;
  border-radius: var(--pp-btn-radius);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-live-toast-dismiss:hover {
  background: var(--pp-surface-hover);
}

.live-toast-fade-enter-active,
.live-toast-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.live-toast-fade-enter-from,
.live-toast-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

/* Atalho "Pular para o conteúdo" */
.painel-skip-link {
  position: absolute;
  left: -9999px;
  top: auto;
  width: 1px;
  height: 1px;
  overflow: hidden;
}

.painel-skip-link:focus {
  position: fixed;
  top: 16px;
  left: 20px;
  width: auto;
  height: auto;
  z-index: var(--pp-z-skip);
  padding: 0.6rem 1.05rem;
  border-radius: var(--pp-btn-radius);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font-weight: 700;
  text-decoration: none;
  outline: 3px solid var(--pp-text-primary);
  outline-offset: 2px;
}

.painel-main-region:focus:not(:focus-visible) {
  outline: none;
}

.painel-tabpanel:focus-visible {
  outline: 2.5px solid var(--pp-accent);
  outline-offset: 4px;
  border-radius: 12px;
}

/* Login e Esqueci minha senha (F62) */
.login-brand-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  margin: 0 auto 0.85rem;
}

.login-password-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.btn-link-forgot {
  background: none;
  border: none;
  padding: 0.15rem 0.25rem;
  color: var(--pp-accent-ink);
  font-size: 0.82rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.forgot-password-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.forgot-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.forgot-help {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
}

.forgot-feedback {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 500;
  line-height: 1.45;
  padding: 0.65rem 0.8rem;
  border-radius: 10px;
}

.forgot-feedback.is-error {
  background: var(--pp-red-bg);
  color: var(--pp-red-text);
  border: 1px solid var(--pp-red-border);
}

.forgot-feedback.is-ok {
  background: var(--pp-green-bg);
  color: var(--pp-green-text);
  border: 1px solid var(--pp-green-border);
}

.forgot-feedback.is-wait {
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
}

.forgot-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.btn-forgot-cancel {
  flex: 1 1 130px;
  min-height: 44px;
  padding: 0.6rem 0.95rem;
  border-radius: var(--pp-btn-radius);
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-forgot-cancel:hover {
  background: var(--pp-surface-hover);
}

.btn-forgot-submit {
  flex: 1 1 150px;
  width: auto;
}

.login-footer-links {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--pp-border);
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.login-access-help {
  margin: 0;
  font-size: 0.84rem;
  color: var(--pp-text-secondary);
  text-align: center;
}

.login-contact-link {
  color: var(--pp-accent-ink);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* F52: badge Administração padronizado em roxo da marca */
.role-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.2rem 0.62rem;
  border-radius: 9999px;
}

.role-admin {
  background: var(--pp-selected-bg);
  color: var(--pp-accent-ink);
  border: 1px solid var(--pp-selected-border);
}

.role-parceiro {
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  border: 1px solid var(--pp-border);
}

.role-estabelecimento {
  background: rgba(57, 87, 128, 0.12);
  color: #395780;
  border: 1px solid rgba(57, 87, 128, 0.3);
}

:global(.painel-page.theme-dark .role-estabelecimento),
:global([data-theme="dark"] .painel-page .role-estabelecimento) {
  background: rgba(208, 228, 255, 0.14);
  color: #d0e4ff;
  border-color: rgba(208, 228, 255, 0.32);
}

.user-name-text {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--pp-text-primary);
}

.login-section {
  max-width: 440px;
  margin: 2rem auto;
}

.login-card {
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 20px;
  padding: 2rem 1.75rem;
  box-shadow: 0 12px 32px -12px rgba(15, 23, 42, 0.14);
}

.login-header {
  text-align: center;
  margin-bottom: 1.5rem;
}

.login-title {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0 0 0.35rem;
  color: var(--pp-text-primary);
}

.login-subtitle {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* Drawer de Ajuda (F28) */
.help-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--pp-z-drawer);
  background: rgba(15, 23, 42, 0.5);
  display: flex;
  justify-content: flex-end;
}

.help-drawer-panel {
  width: min(400px, 100vw);
  height: 100%;
  background: var(--pp-surface);
  border-left: 1px solid var(--pp-border);
  box-shadow: -12px 0 36px rgba(15, 23, 42, 0.24);
  display: flex;
  flex-direction: column;
}

.help-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--pp-border);
}

.help-drawer-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.btn-close-help-drawer {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  border-radius: var(--pp-btn-radius);
  border: 1px solid transparent;
  background: transparent;
  color: var(--pp-text-primary);
  cursor: pointer;
}

.btn-close-help-drawer:hover {
  background: var(--pp-surface-hover);
}

.help-drawer-body {
  padding: 1.15rem 1.25rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.help-section {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.help-section-title {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.help-list {
  margin: 0;
  padding-left: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  font-size: 0.83rem;
  line-height: 1.48;
  color: var(--pp-text-secondary);
}

.help-list strong {
  color: var(--pp-text-primary);
}

.help-shortcuts-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  font-size: 0.83rem;
}

.help-shortcuts-list > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  color: var(--pp-text-secondary);
}

.help-shortcuts-list dd {
  margin: 0;
  display: inline-flex;
  gap: 0.25rem;
}

.help-shortcuts-list kbd {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.78rem;
  font-weight: 600;
  padding: 0.12rem 0.45rem;
  border-radius: 6px;
  background: var(--pp-surface-alt);
  border: 1px solid var(--pp-border);
  color: var(--pp-text-primary);
}

.help-support-box {
  padding-top: 1rem;
  border-top: 1px solid var(--pp-border);
}

.help-support-text {
  margin: 0;
  font-size: 0.83rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
}

/* Modal do Mapa do Multei (F8 + F39) */
.multei-map-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--pp-z-modal-map);
  background: rgba(15, 23, 42, 0.74);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.multei-map-modal-card {
  width: 100%;
  max-width: 1040px;
  max-height: 92dvh;
  overflow-y: auto;
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: 18px;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.32);
  display: flex;
  flex-direction: column;
}

.multei-map-modal-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--pp-border);
}

.multei-map-modal-headings {
  flex: 1;
  min-width: 240px;
}

.multei-map-modal-title {
  margin: 0 0 0.25rem;
  font-size: 1.08rem;
  font-weight: 700;
  color: var(--pp-text-primary);
}

.multei-map-modal-subtitle {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.45;
  color: var(--pp-text-secondary);
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.multei-map-error {
  margin: 0.35rem 0 0;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  background: var(--pp-red-bg);
  border: 1px solid var(--pp-red-border);
  color: var(--pp-red-text);
  font-size: 0.84rem;
  font-weight: 500;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.btn-retry-map-inline {
  min-height: 32px;
  padding: 0.22rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--pp-red-border);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.multei-map-legend {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0.45rem 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
}

.multei-map-legend-pin {
  width: 12px;
  height: 12px;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  background: #e11d48;
  border: 2px solid #ffffff;
  box-shadow: 0 0 0 1.5px #e11d48;
  flex-shrink: 0;
}

.multei-map-modal-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.btn-open-multei-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 38px;
  padding: 0.4rem 0.85rem;
  border-radius: var(--pp-btn-radius);
  border: 1px solid var(--pp-border-strong);
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  font-size: 0.84rem;
  font-weight: 600;
  text-decoration: none;
}

.btn-open-multei-tab:hover {
  background: var(--pp-surface-hover);
}

.btn-close-multei-map {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 38px;
  padding: 0.4rem 0.88rem;
  border-radius: var(--pp-btn-radius);
  border: 1px solid var(--pp-accent);
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-close-multei-map:hover {
  background: var(--pp-accent-hover);
}

.multei-map-modal-body {
  width: 100%;
  background: var(--pp-surface-alt);
}

/* Lightbox (F40 botão fixo 44px + F42 zoom 1×/2× e navegação) */
.lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--pp-z-lightbox);
  background: rgba(10, 14, 23, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4.25rem 1rem 1.25rem;
}

.btn-close-lightbox {
  position: fixed;
  top: 0.85rem;
  right: 1rem;
  z-index: calc(var(--pp-z-lightbox) + 1);
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  min-width: 44px;
  min-height: 44px;
  padding: 0.45rem 0.95rem;
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #cbd5e1;
  border-radius: var(--pp-btn-radius);
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.lightbox-content {
  width: min(1080px, 94vw);
  max-height: calc(100dvh - 5.5rem);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.lightbox-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 0.85rem;
  color: #f8fafc;
}

.lightbox-title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: #f8fafc;
  flex: 1 1 220px;
}

.lightbox-counter {
  color: #cbd5e1;
  font-weight: 500;
  margin-left: 0.25rem;
}

.lightbox-toolbar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.btn-lightbox-tool {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 38px;
  padding: 0.35rem 0.78rem;
  border-radius: var(--pp-btn-radius);
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: rgba(15, 23, 42, 0.85);
  color: #f8fafc;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-lightbox-tool:hover {
  background: rgba(30, 41, 59, 0.95);
}

.lightbox-stage {
  overflow: auto;
  border-radius: 12px;
  background: #0f172a;
  display: flex;
  align-items: center;
  justify-content: center;
  max-height: calc(100dvh - 9.5rem);
}

.lightbox-stage.is-zoomed {
  align-items: flex-start;
  justify-content: flex-start;
}

.lightbox-img {
  max-width: 100%;
  max-height: calc(100dvh - 9.5rem);
  object-fit: contain;
  display: block;
  cursor: zoom-in;
  transition: transform 0.18s ease;
  transform-origin: top left;
}

.lightbox-img.is-zoomed {
  transform: scale(2);
  cursor: zoom-out;
}

/* Abas de módulos principais */
.admin-panel-section,
.instagram-management-section,
.painel-main-region,
.painel-tabpanel {
  min-width: 0;
  max-width: 100%;
}

.admin-module-tabs {
  position: relative;
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  overflow-y: hidden;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  gap: 0.25rem;
  box-shadow: inset 0 -1.5px 0 var(--pp-border);
  margin-bottom: 1.35rem;
  scrollbar-width: thin;
}

.admin-module-tab-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0.6rem 0.95rem;
  border: none;
  border-bottom: 2.5px solid transparent;
  background: transparent;
  color: var(--pp-text-secondary);
  font-size: 0.88rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}

.admin-module-tab-btn:hover {
  color: var(--pp-text-primary);
  background: var(--pp-surface-alt);
}

.admin-module-tab-btn:focus-visible {
  outline: 2.5px solid var(--pp-accent);
  outline-offset: -3px;
}

.admin-module-tab-btn.is-active {
  color: var(--pp-accent-ink);
  border-bottom-color: var(--pp-accent);
  font-weight: 700;
}

/* F49: tokens dedicados para badge das abas no claro e escuro */
.module-tab-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.35rem;
  height: 1.35rem;
  padding: 0 0.42rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--pp-tab-badge-bg);
  color: var(--pp-text-primary);
}

.admin-module-tab-btn.is-active .module-tab-badge {
  background: var(--pp-selected-bg);
  color: var(--pp-accent-ink);
  border: 1px solid var(--pp-selected-border);
}

.dev-mock-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.25rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--pp-amber-bg);
  color: var(--pp-amber-text);
  border: 1px solid var(--pp-amber-border);
  white-space: nowrap;
}

.btn-reset-mocks {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 34px;
  padding: 0.3rem 0.7rem;
  border-radius: var(--pp-btn-radius);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--pp-surface-alt);
  color: var(--pp-text-primary);
  border: 1px solid var(--pp-border);
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn-reset-mocks:hover {
  border-color: var(--pp-accent);
  background: var(--pp-surface-hover);
}

.dev-mock-login-box {
  margin-top: 1.15rem;
  padding: 0.85rem 0.95rem;
  border-radius: 12px;
  background: var(--pp-surface-alt);
  border: 1px dashed var(--pp-border-strong);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.dev-mock-login-title {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pp-text-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.38rem;
}

.dev-mock-login-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

.btn-dev-mock-login {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 38px;
  padding: 0.45rem 0.65rem;
  border-radius: var(--pp-btn-radius);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--pp-surface);
  color: var(--pp-text-primary);
  border: 1px solid var(--pp-border);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.btn-dev-mock-login:hover:not(:disabled) {
  border-color: var(--pp-accent);
  background: var(--pp-surface-hover);
}

.btn-dev-mock-login:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

@media (max-width: 960px), (pointer: coarse) {
  .btn-live-toast-dismiss,
  .btn-live-toast-view,
  .btn-close-help-drawer,
  .btn-lightbox-tool,
  .btn-session-help,
  .btn-logout {
    min-height: 44px;
  }

  .btn-live-toast-dismiss,
  .btn-close-help-drawer {
    min-width: 44px;
  }
}

@media (max-width: 640px) {
  .painel-page {
    padding: 1rem 0.75rem 3.5rem;
  }

  .panel-brand-mark {
    border-right: none;
    padding-right: 0;
  }

  .user-session-bar {
    width: 100%;
    box-sizing: border-box;
  }
}

@media (max-width: 520px) {
  .dev-mock-login-actions {
    grid-template-columns: minmax(0, 1fr);
  }

  .live-toast-region {
    right: 0.75rem;
    bottom: 0.75rem;
    width: calc(100vw - 1.5rem);
  }
}
</style>
