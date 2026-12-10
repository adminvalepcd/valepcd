<template>
  <MulteiInfoShell active="o-que-registrar">
    <div class="what-to-report-page-body">
      <MulteiWhatToReportContent
        :heading-level="1"
        title-id="o-que-registrar-titulo"
        :expand-all="true"
      />

      <!-- Próximos passos -->
      <section class="next-steps" aria-labelledby="proximos-passos">
        <h2 id="proximos-passos" class="next-steps-title">Viu algum desses problemas?</h2>
        <p class="next-steps-text">
          Registre no mapa em poucos segundos. É anônimo, e rostos e placas são desfocados automaticamente.
        </p>
        <div class="next-steps-actions">
          <NuxtLink :to="multeiRoute('/multei')" class="next-steps-cta">
            <MulteiIcon name="map" :size="18" />
            <span>Registrar no mapa do Multei</span>
          </NuxtLink>
          <NuxtLink :to="multeiRoute('/multei/orientacoes')" class="next-steps-link">
            <span>Ver orientações e guia de foto</span>
            <MulteiIcon name="arrow-right" :size="16" />
          </NuxtLink>
        </div>
      </section>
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
  title: 'O que posso registrar no Multei? Vagas PcD e mobilidade urbana | Vale PcD',
  meta: [
    {
      name: 'description',
      content: 'Veja o que dá para registrar no Multei: carros em vaga PcD sem credencial, calçadas e faixas bloqueadas, calçadas esburacadas, falta de rampas e piso tátil danificado.'
    }
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' }
  ]
});

useMulteiSeo({
  shareTitle: 'O que posso registrar no Multei?',
  shareDescription: 'Infrações em vagas PcD e problemas de mobilidade urbana (calçadas esburacadas, falta de rampas etc.): veja exemplos e a base legal de cada um.'
});
</script>

<style scoped>
.what-to-report-page-body {
  display: flex;
  flex-direction: column;
  gap: 2.25rem;
  --mp-text: var(--text, #171c26);
  --mp-text-muted: var(--text-muted, #475466);
  --mp-surface: var(--surface, #ffffff);
  --mp-surface-subtle: var(--surface-elevated, #f1f5f9);
  --mp-border: var(--border, rgba(15, 23, 42, 0.12));
  --mp-primary: var(--primary, #86007d);
  --mp-primary-ink: var(--primary-ink, #86007d);
  --mp-primary-soft: rgba(134, 0, 125, 0.12);
  --mp-primary-on: #ffffff;
  --mp-warn-bg: rgba(200, 120, 68, 0.16);
  --mp-warn-fg: #9a3412;
  --mp-info-bg: rgba(107, 146, 200, 0.18);
  --mp-info-fg: #1e40af;
}

:global([data-theme="dark"] .what-to-report-page-body) {
  --mp-primary: #f687d4;
  --mp-primary-ink: #f687d4;
  --mp-primary-soft: rgba(246, 135, 212, 0.16);
  --mp-primary-on: #0f121a;
  --mp-warn-bg: rgba(255, 217, 167, 0.14);
  --mp-warn-fg: #ffd9a7;
  --mp-info-bg: rgba(208, 228, 255, 0.14);
  --mp-info-fg: #d0e4ff;
}

.next-steps {
  padding: 2rem 1.75rem;
  border-radius: 20px;
  background: var(--surface, #ffffff);
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.16));
}

.next-steps-title {
  margin: 0 0 0.55rem;
  font-size: clamp(1.35rem, 2.8vw, 1.65rem);
  font-weight: 700;
  color: var(--text, #171c26);
}

.next-steps-text {
  margin: 0 0 1.35rem;
  max-width: 64ch;
  color: var(--text-muted, #475466);
  line-height: 1.6;
}

.next-steps-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem 1.25rem;
}

.next-steps-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  min-height: 46px;
  padding: 0.75rem 1.5rem;
  border-radius: 9999px;
  background: var(--primary, #86007d);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.96rem;
  text-decoration: none;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.next-steps-cta:hover {
  background: var(--primary-hover, #a8009d);
  transform: translateY(-1px);
}

.next-steps-link {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  color: var(--primary-ink, #86007d);
  font-weight: 700;
  font-size: 0.95rem;
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1.5px;
}

:global([data-theme="dark"] .next-steps-cta) {
  background: #f687d4;
  color: #0f121a;
}

:global([data-theme="dark"] .next-steps-cta:hover) {
  background: #fbb8e6;
}

@media (max-width: 640px) {
  .next-steps {
    padding: 1.4rem 1.15rem;
  }

  .next-steps-cta {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .next-steps-cta {
    transition: none;
  }
}
</style>
