<template>
  <MulteiInfoShell active="termos">
    <article id="topo-termos" class="terms-article-wrapper">
      <MulteiTermsContent
        heading-tag="h1"
        title-id="multei-termos-page-title"
        :show-toc="true"
        :theme-aware="true"
      />
    </article>

    <div class="bottom-nav-footer">
      <NuxtLink :to="multeiRoute('/multei')" class="btn-return-map">
        <MulteiIcon name="map" :size="18" />
        <span>Voltar ao Mapa do Multei</span>
      </NuxtLink>
    </div>
  </MulteiInfoShell>
</template>

<script setup lang="ts">
import { isMulteiAppRoute, resolveMulteiRoutePath } from '~/utils/multeiStandalone';

const route = useRoute();
const localePath = useLocalePath();

const multeiRoute = (target: string) => {
  if (isMulteiAppRoute(route.path)) {
    return resolveMulteiRoutePath(target, route.path);
  }
  return localePath(target);
};

useHead({
  title: 'Termos de Uso e Política de Privacidade - Multei | Vale PcD',
  meta: [
    {
      name: 'description',
      content:
        'Termos de Uso e Política de Privacidade completos do Multei, plataforma anônima e colaborativa de mobilidade urbana mantida pela ONG Vale PcD.'
    }
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' }
  ]
});

useMulteiSeo({
  shareTitle: 'Termos de Uso e Privacidade do Multei',
  shareDescription:
    'Como o Multei protege seu anonimato e seus dados: regras de uso, desfoque de rosto e placa e retenção de informações.'
});
</script>

<style scoped>
.terms-article-wrapper {
  scroll-margin-top: 104px;
}

.bottom-nav-footer {
  margin-top: 2.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border, rgba(0, 0, 0, 0.12));
  display: flex;
  justify-content: flex-start;
}

.btn-return-map {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  min-height: 46px;
  background: var(--primary, #86007d);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.96rem;
  padding: 0.75rem 1.65rem;
  border-radius: 9999px;
  text-decoration: none;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.btn-return-map:hover {
  background: var(--primary-hover, #a8009d);
  transform: translateY(-1px);
}

:global([data-theme="dark"] .btn-return-map) {
  background: #f687d4;
  color: #0f121a;
}

:global([data-theme="dark"] .btn-return-map:hover) {
  background: #fbb8e6;
}

@media (max-width: 640px) {
  .btn-return-map {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .btn-return-map {
    transition: none;
  }
}
</style>
