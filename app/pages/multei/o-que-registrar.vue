<template>
  <div class="what-to-report-page container">
    <!-- Caminho de navegação -->
    <nav class="breadcrumb" aria-label="Você está em">
      <ol>
        <li><NuxtLink to="/multei">Multei</NuxtLink></li>
        <li><span aria-current="page">O que posso registrar?</span></li>
      </ol>
    </nav>

    <MulteiBrandLogo />

    <MulteiWhatToReportContent :heading-level="1" title-id="o-que-registrar-titulo" />

    <!-- Próximos passos -->
    <section class="next-steps" aria-labelledby="proximos-passos">
      <h2 id="proximos-passos" class="next-steps-title">Viu algum desses problemas?</h2>
      <p class="next-steps-text">
        Registre no mapa em poucos segundos. É anônimo, e rostos e placas são desfocados automaticamente.
      </p>
      <div class="next-steps-actions">
        <NuxtLink to="/multei" class="btn btn-primary next-steps-cta">Registrar no mapa do Multei</NuxtLink>
        <NuxtLink to="/multei/orientacoes" class="next-steps-link">Ver orientações de uso</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup>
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
.what-to-report-page {
  max-width: 820px;
  margin: 0 auto;
  padding: 2rem 1.25rem 4.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.breadcrumb ol {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 0.9rem;
  color: var(--text-muted, #475466);
}

.breadcrumb li + li::before {
  content: '›';
  margin-right: 0.4rem;
  color: var(--text-muted, #475466);
}

.breadcrumb a {
  color: var(--primary, #86007D);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.breadcrumb [aria-current='page'] {
  font-weight: 700;
  color: var(--text, #1e293b);
}

.next-steps {
  margin-top: 0.5rem;
  padding: 1.75rem 1.5rem;
  border-radius: 20px;
  background: linear-gradient(135deg, #1e293b, #0f172a);
  color: #ffffff;
  text-align: center;
}

.next-steps-title {
  margin: 0 0 0.5rem;
  font-size: clamp(1.3rem, 3vw, 1.6rem);
  font-weight: 800;
  color: #ffffff;
}

.next-steps-text {
  margin: 0 auto 1.25rem;
  max-width: 560px;
  color: #cbd5e1;
  line-height: 1.6;
}

.next-steps-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 1rem;
}

.next-steps-cta {
  padding: 0.9rem 1.5rem;
  border-radius: 9999px;
  font-weight: 800;
}

.next-steps-link {
  color: #ffffff;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.next-steps-cta:focus-visible,
.next-steps-link:focus-visible,
.breadcrumb a:focus-visible {
  outline: 3px solid #f5b8f0;
  outline-offset: 3px;
}

/* Tema escuro (somente nesta página; o modal do mapa é sempre claro) */
:global([data-theme="dark"]) .what-to-report-page :deep(.what-to-report-title),
:global([data-theme="dark"]) .what-to-report-page :deep(.what-to-report-section-title) {
  color: #f8fafc;
}

:global([data-theme="dark"]) .what-to-report-page :deep(.what-to-report-intro) {
  color: #cbd5e1;
}

:global([data-theme="dark"]) .what-to-report-page :deep(.report-summary-card) {
  background: #171c26;
  border-color: #334155;
}

:global([data-theme="dark"]) .what-to-report-page :deep(.report-summary-trigger) {
  color: #f8fafc;
}

:global([data-theme="dark"]) .what-to-report-page :deep(.report-summary-body) {
  color: #cbd5e1;
}

:global([data-theme="dark"]) .what-to-report-page :deep(.report-legal-base) {
  background: #0f131a;
  color: #f8fafc;
}

@media (max-width: 640px) {
  .what-to-report-page {
    padding: 1.25rem 1rem 3rem;
  }
}
</style>
