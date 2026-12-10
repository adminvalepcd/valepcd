<template>
  <div class="multei-info-shell container">
    <!-- Barra superior unificada: retorno ao mapa + marca (+ tema no modo app instalado) -->
    <div class="info-shell-top">
      <NuxtLink
        :to="resolveNav('/multei')"
        class="info-shell-back"
        title="Voltar para o mapa interativo do Multei"
      >
        <MulteiIcon name="arrow-left" :size="18" :stroke-width="2.4" />
        <span>Voltar ao Mapa</span>
      </NuxtLink>

      <div class="info-shell-top-right">
        <MulteiBrandLogo compact align="left" />

        <button
          v-if="isAppScope"
          type="button"
          class="info-shell-theme-btn"
          :aria-label="currentTheme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'"
          :title="currentTheme === 'dark' ? 'Tema claro' : 'Tema escuro'"
          @click="toggleTheme"
        >
          <MulteiIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="18" />
        </button>
      </div>
    </div>

    <!-- Navegação entre as 5 páginas informativas independentes do Multei -->
    <nav class="info-shell-nav" aria-label="Páginas informativas do Multei">
      <ul class="info-shell-tabs" role="list">
        <li v-for="item in navItems" :key="item.id">
          <NuxtLink
            :to="resolveNav(item.to)"
            class="info-shell-tab"
            :class="{ 'is-active': item.id === active }"
            :aria-current="item.id === active ? 'page' : undefined"
          >
            {{ item.label }}
          </NuxtLink>
        </li>
      </ul>
    </nav>

    <!-- Aviso de idioma quando o visitante está em /en ou /es -->
    <aside
      v-if="locale !== 'pt'"
      class="info-shell-locale-notice"
      role="note"
      :aria-label="locale === 'es' ? 'Aviso de idioma' : 'Language notice'"
    >
      <MulteiIcon name="info" :size="18" class="locale-notice-icon" />
      <p class="locale-notice-text">
        <template v-if="locale === 'es'">
          La documentación de Multei está disponible actualmente solo en portugués (Brasil), ya que trata de leyes de tránsito y servicios públicos brasileños.
        </template>
        <template v-else>
          Multei documentation is currently available in Portuguese (Brazil) only, as it covers Brazilian traffic laws and municipal services.
        </template>
      </p>
      <NuxtLink :to="switchLocalePath('pt')" class="locale-notice-link">
        {{ locale === 'es' ? 'Ver en portugués' : 'Switch to Portuguese' }}
      </NuxtLink>
    </aside>

    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { isMulteiAppRoute, resolveMulteiRoutePath } from '~/utils/multeiStandalone';

export type MulteiInfoSectionId =
  | 'sobre'
  | 'orientacoes'
  | 'o-que-registrar'
  | 'credencial'
  | 'termos';

defineProps<{
  active: MulteiInfoSectionId;
}>();

const route = useRoute();
const { locale } = useI18n();
const localePath = useLocalePath();
const switchLocalePath = useSwitchLocalePath();
const { currentTheme, toggleTheme } = useSitePreferences();

const isAppScope = computed(() => isMulteiAppRoute(route.path));

const navItems: Array<{ id: MulteiInfoSectionId; label: string; to: string }> = [
  { id: 'sobre', label: 'Sobre', to: '/multei/sobre' },
  { id: 'orientacoes', label: 'Como usar', to: '/multei/orientacoes' },
  { id: 'o-que-registrar', label: 'O que registrar', to: '/multei/o-que-registrar' },
  { id: 'credencial', label: 'Credencial PcD', to: '/multei/credencial' },
  { id: 'termos', label: 'Termos e Privacidade', to: '/multei/termos' }
];

const resolveNav = (target: string) => {
  if (isAppScope.value) {
    return resolveMulteiRoutePath(target, route.path);
  }
  return localePath(target);
};
</script>

<style scoped>
.multei-info-shell {
  max-width: 920px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 4.5rem;
}

.info-shell-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.85rem 1.25rem;
  margin-bottom: 1.1rem;
}

.info-shell-top-right {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
}

.info-shell-back {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0.55rem 1.15rem;
  border-radius: 9999px;
  background: var(--surface, #ffffff);
  color: var(--primary-ink, #86007D);
  border: 1.5px solid var(--primary-ink, #86007D);
  font-weight: 700;
  font-size: 0.94rem;
  text-decoration: none;
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.15s ease;
}

.info-shell-back:hover {
  background: var(--primary, #86007D);
  border-color: var(--primary, #86007D);
  color: #ffffff;
  transform: translateX(-2px);
}

.info-shell-theme-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 9999px;
  background: var(--surface, #ffffff);
  color: var(--text, #171C26);
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.2));
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
}

.info-shell-theme-btn:hover {
  border-color: var(--primary-ink, #86007D);
  color: var(--primary-ink, #86007D);
}

.info-shell-nav {
  margin-bottom: 2rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border, rgba(0, 0, 0, 0.1));
}

.info-shell-tabs {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.info-shell-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0.5rem 1rem;
  border-radius: 9999px;
  background: var(--surface, #ffffff);
  color: var(--text-muted, #475466);
  border: 1px solid var(--border-hover, rgba(0, 0, 0, 0.16));
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.info-shell-tab:hover {
  color: var(--primary-ink, #86007D);
  border-color: var(--primary-ink, #86007D);
}

.info-shell-tab.is-active {
  background: var(--primary, #86007D);
  border-color: var(--primary, #86007D);
  color: #ffffff;
  font-weight: 700;
}

.info-shell-locale-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem 1rem;
  margin-bottom: 1.75rem;
  padding: 0.9rem 1.15rem;
  border-radius: 14px;
  background: var(--surface, #ffffff);
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.2));
}

.locale-notice-icon {
  color: var(--info-ink, #1E40AF);
  flex-shrink: 0;
}

.locale-notice-text {
  margin: 0;
  flex: 1 1 260px;
  font-size: 0.92rem;
  line-height: 1.5;
  color: var(--text, #171C26);
  max-width: 68ch;
}

.locale-notice-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--primary-ink, #86007D);
  text-decoration: underline;
  text-underline-offset: 3px;
  white-space: nowrap;
}

:global([data-theme="dark"] .info-shell-back:hover) {
  background: #F687D4;
  border-color: #F687D4;
  color: #0F121A;
}

:global([data-theme="dark"] .info-shell-tab.is-active) {
  background: #F687D4;
  border-color: #F687D4;
  color: #0F121A;
}

@media (max-width: 640px) {
  .multei-info-shell {
    padding: 1.15rem 1rem 3.5rem;
  }

  .info-shell-tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    padding-bottom: 0.25rem;
  }

  .info-shell-tabs::-webkit-scrollbar {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .info-shell-back,
  .info-shell-tab,
  .info-shell-theme-btn {
    transition: none;
  }
}
</style>
