<template>
  <MulteiInfoShell active="orientacoes">
    <header class="hero-header">
      <h1 class="page-title">
        Como usar o <span class="brand-accent">Multei</span>
      </h1>
      <p class="page-subtitle">
        Registre em poucos passos uma vaga PcD ou de pessoa idosa ocupada sem direito, ou problemas de mobilidade
        urbana (calçadas esburacadas, falta de rampas etc.). O registro é gratuito, anônimo e protege sua privacidade.
      </p>
    </header>

    <!-- 1. O que é o Multei -->
    <section class="info-card" aria-labelledby="sec-about">
      <div class="info-card-header">
        <span class="icon-circle" aria-hidden="true">
          <MulteiIcon name="shield-check" :size="22" />
        </span>
        <h2 id="sec-about" class="card-title">O que é o Multei?</h2>
      </div>
      <p class="card-text">
        O <strong>Multei</strong> é um mapa colaborativo da ONG <strong>Vale PcD</strong>. Qualquer pessoa pode
        registrar o uso irregular de vagas exclusivas e problemas de mobilidade urbana (calçadas esburacadas, falta de
        rampas etc.). Os registros viram dados públicos que ajudam a cobrar fiscalização e melhorias,
        <strong>sem expor ninguém</strong>.
      </p>
      <p class="card-text">
        Antes de qualquer foto aparecer no mapa, o sistema <strong>desfoca automaticamente placas de veículos e rostos
        de pessoas</strong>. Você não precisa criar conta nem informar seus dados.
      </p>
      <p class="card-text is-notice">
        <strong>Importante:</strong> o Multei não aplica multas e não substitui a fiscalização oficial. Para pedir
        fiscalização na hora, procure o órgão de trânsito da sua cidade.
      </p>
    </section>

    <!-- 2. O que dá para registrar -->
    <section class="guide-section" aria-labelledby="sec-types">
      <div class="section-heading">
        <h2 id="sec-types" class="section-title">O que dá para registrar</h2>
        <p class="section-lead">
          O mapa recebe dois grandes grupos de ocorrências ligadas à acessibilidade e ao direito de ir e vir.
        </p>
      </div>

      <div class="category-grid">
        <article class="category-card">
          <span class="icon-circle is-purple" aria-hidden="true">
            <MulteiIcon name="car" :size="22" />
          </span>
          <h3 class="step-title">Infração de trânsito</h3>
          <p class="step-text">
            Carro sem credencial em vaga exclusiva para pessoa com deficiência ou pessoa idosa, carro parado em área
            zebrada ou sobre a faixa de pedestres.
          </p>
        </article>

        <article class="category-card">
          <span class="icon-circle is-orange" aria-hidden="true">
            <MulteiIcon name="alert-triangle" :size="22" />
          </span>
          <h3 class="step-title">Mobilidade urbana</h3>
          <p class="step-text">
            Calçada irregular ou quebrada, obstáculos no caminho, obras sem passagem segura, falta de rampa ou de
            outros itens de acessibilidade.
          </p>
        </article>
      </div>

      <div class="cross-link-row">
        <NuxtLink :to="multeiRoute('/multei/o-que-registrar')" class="cross-link">
          <span>Ver todos os casos aceitos, regra de shoppings e base legal</span>
          <MulteiIcon name="arrow-right" :size="16" />
        </NuxtLink>
      </div>
    </section>

    <!-- 3. Passo a passo -->
    <section class="guide-section" aria-labelledby="sec-how-to">
      <div class="section-heading">
        <h2 id="sec-how-to" class="section-title">Como registrar uma ocorrência</h2>
      </div>

      <ol class="steps-grid">
        <li class="step-card">
          <span class="step-number" aria-hidden="true">1</span>
          <h3 class="step-title">Toque em “Registrar”</h3>
          <p class="step-text">
            No mapa, toque no botão “Registrar” e escolha o tipo de ocorrência. A localização (GPS) só é pedida quando
            você toca em “Registrar” ou em “Ativar GPS”, nunca ao abrir a página.
          </p>
        </li>

        <li class="step-card">
          <span class="step-number" aria-hidden="true">2</span>
          <h3 class="step-title">Tire ou envie a foto</h3>
          <p class="step-text">
            Use a câmera na hora ou escolha uma foto da galeria. Confira abaixo os exemplos visuais de enquadramento.
          </p>
        </li>

        <li class="step-card">
          <span class="step-number" aria-hidden="true">3</span>
          <h3 class="step-title">Aguarde a análise</h3>
          <p class="step-text">
            Em poucos segundos, a validação automática confere a foto e desfoca placas e rostos.
          </p>
        </li>

        <li class="step-card">
          <span class="step-number" aria-hidden="true">4</span>
          <h3 class="step-title">Confira o local e conclua</h3>
          <p class="step-text">
            Veja se o pino está no lugar certo (com o GPS ativo, ele já vem preenchido) e conclua. A ocorrência aparece
            no mapa.
          </p>
        </li>
      </ol>
    </section>

    <!-- 4. Foto ideal com ilustrações acessíveis -->
    <section class="guide-section" aria-labelledby="sec-photo">
      <div class="section-heading">
        <h2 id="sec-photo" class="section-title">O que deve aparecer na foto?</h2>
        <p class="section-lead">
          A melhor foto mostra <strong>o problema e o contexto ao mesmo tempo</strong>. Em vagas, mostre o veículo
          estacionado <strong>junto com a placa de sinalização PcD ou a pintura no chão</strong>.
        </p>
      </div>

      <MulteiPhotoFramingGuides />
    </section>

    <!-- 5. Depois do registro -->
    <section class="guide-section" aria-labelledby="sec-after">
      <div class="section-heading">
        <h2 id="sec-after" class="section-title">Acompanhe e ajude a manter o mapa certo</h2>
      </div>

      <div class="after-grid">
        <article class="step-card">
          <span class="icon-circle is-green" aria-hidden="true">
            <MulteiIcon name="check-circle" :size="20" />
          </span>
          <h3 class="step-title">Problema resolvido</h3>
          <p class="step-text">
            Passou por um problema de mobilidade urbana que já foi consertado? Abra a ocorrência, toque em “Problema
            resolvido” e envie uma foto atual do local. A correção é confirmada pelo órgão responsável ou pela
            moderação.
          </p>
        </article>

        <article class="step-card">
          <span class="icon-circle is-blue" aria-hidden="true">
            <MulteiIcon name="bell" :size="20" />
          </span>
          <h3 class="step-title">Me avise quando resolver</h3>
          <p class="step-text">
            Nas ocorrências de mobilidade urbana, deixe seu e-mail e receba <strong>um único aviso</strong> quando o
            problema for resolvido. O e-mail é guardado de forma protegida e apagado logo depois do aviso.
          </p>
        </article>

        <article class="step-card">
          <span class="icon-circle is-orange" aria-hidden="true">
            <MulteiIcon name="flag" :size="20" />
          </span>
          <h3 class="step-title">Reportar ocorrência</h3>
          <p class="step-text">
            Viu uma placa ou um rosto sem desfoque, um registro duplicado ou um endereço errado? Abra a ocorrência e
            toque em “Reportar ocorrência”. Em casos de privacidade, a foto fica oculta até a moderação revisar.
          </p>
        </article>
      </div>
    </section>

    <!-- 6. Segurança e funcionamento -->
    <section class="warning-banner" aria-labelledby="sec-limits">
      <div class="warning-header">
        <MulteiIcon name="info" :size="22" class="warning-icon" />
        <h2 id="sec-limits" class="warning-title">Segurança e funcionamento</h2>
      </div>

      <ul class="warning-list">
        <li>
          <strong>Sua segurança vem primeiro:</strong> não aborde nem discuta com motoristas e não se coloque em risco
          para tirar a foto. Fotografe de um lugar seguro.
        </li>
        <li>
          <strong>A validação automática pode errar:</strong> às vezes uma foto válida é recusada ou a análise demora
          um pouco mais. Se isso acontecer, tente de outro ângulo, com mais luz e mostrando a sinalização.
        </li>
        <li>
          <strong>Por que aparece anúncio:</strong> a análise automática das fotos tem custo. Para manter o Multei
          gratuito, um anúncio curto pode aparecer entre um registro e outro, nunca no meio de um registro comum.
        </li>
        <li>
          <strong>Tem direito à vaga e ainda não tem a credencial?</strong>{{ ' ' }}
          <NuxtLink :to="multeiRoute('/multei/credencial')" class="inline-link">Veja como pedir a credencial de estacionamento no seu estado</NuxtLink>.
        </li>
      </ul>
    </section>

    <!-- 7. Próximo passo: Mapa em destaque + feedback secundário -->
    <section class="action-cta-card" aria-labelledby="sec-cta">
      <h2 id="sec-cta" class="action-cta-title">Pronto para registrar no mapa?</h2>
      <p class="action-cta-desc">
        Abra o mapa interativo para consultar barreiras perto de você ou fazer um registro anônimo. Encontrou um erro
        ou tem uma sugestão? Você também pode enviar um feedback rápido sem se identificar.
      </p>
      <div class="action-cta-buttons">
        <NuxtLink :to="multeiRoute('/multei')" class="btn-cta-primary">
          <MulteiIcon name="map" :size="18" />
          <span>Abrir mapa e registrar</span>
        </NuxtLink>

        <a
          href="https://forms.gle/NiC1PMVnJEdXajjs8"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-cta-secondary"
        >
          <MulteiIcon name="message-square" :size="18" />
          <span>Enviar sugestão anônima</span>
          <NewWindowIcon />
        </a>
      </div>
    </section>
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
  title: 'Como usar o Multei: guia para registrar ocorrências | Vale PcD',
  meta: [
    {
      name: 'description',
      content: 'Aprenda a registrar no Multei vagas PcD ocupadas sem direito e problemas de mobilidade urbana, como calçadas esburacadas e falta de rampas: foto ideal, resolução e mais.'
    }
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' }
  ]
});

useMulteiSeo({
  shareTitle: 'Orientações de uso do Multei',
  shareDescription: 'Dicas para registrar ocorrências no Multei: como fotografar vagas PcD e problemas de mobilidade urbana (calçadas esburacadas, falta de rampas etc.) com segurança.'
});
</script>

<style scoped>
.hero-header {
  margin-bottom: 2.25rem;
}

.page-title {
  font-size: clamp(1.85rem, 4vw, 2.55rem);
  font-weight: 700;
  color: var(--text, #171c26);
  line-height: 1.18;
  margin: 0 0 0.85rem;
  text-wrap: balance;
}

.brand-accent {
  color: var(--primary-ink, #86007d);
}

.page-subtitle {
  font-size: 1.05rem;
  color: var(--text-muted, #475466);
  max-width: 68ch;
  margin: 0;
  line-height: 1.65;
}

/* Card "O que é o Multei" */
.info-card {
  background: var(--surface, #ffffff);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.1));
  border-radius: 18px;
  padding: 1.75rem;
  margin-bottom: 2.75rem;
}

.info-card-header {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  margin-bottom: 1rem;
}

.icon-circle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(134, 0, 125, 0.1);
  color: var(--primary-ink, #86007d);
  flex-shrink: 0;
}

.icon-circle.is-purple {
  background: rgba(134, 0, 125, 0.12);
  color: var(--primary-ink, #86007d);
}

.icon-circle.is-orange {
  background: rgba(200, 120, 68, 0.16);
  color: #9a3412;
}

.icon-circle.is-green {
  background: rgba(80, 164, 86, 0.15);
  color: var(--success-ink, #166534);
}

.icon-circle.is-blue {
  background: rgba(107, 146, 200, 0.18);
  color: var(--info-ink, #1e40af);
}

.card-title {
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0;
}

.card-text {
  font-size: 1rem;
  color: var(--text-muted, #475466);
  line-height: 1.65;
  max-width: 68ch;
  margin: 0 0 0.85rem;
}

.card-text:last-child {
  margin-bottom: 0;
}

.card-text.is-notice {
  color: var(--text, #171c26);
  padding-top: 0.5rem;
  border-top: 1px solid var(--border, rgba(0, 0, 0, 0.08));
}

/* Seções de guia */
.guide-section {
  margin-bottom: 2.75rem;
}

.section-heading {
  margin-bottom: 1.25rem;
}

.section-title {
  font-size: clamp(1.35rem, 2.6vw, 1.65rem);
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0 0 0.45rem;
  scroll-margin-top: 104px;
}

.section-lead {
  font-size: 1rem;
  color: var(--text-muted, #475466);
  line-height: 1.6;
  max-width: 68ch;
  margin: 0;
}

.category-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.15rem;
}

.category-card {
  background: var(--surface, #ffffff);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.1));
  border-radius: 16px;
  padding: 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.cross-link-row {
  margin-top: 1rem;
}

.cross-link {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--primary-ink, #86007d);
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1.5px;
}

.cross-link:hover {
  opacity: 0.85;
}

/* Passos */
.steps-grid {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.after-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.step-card {
  background: var(--surface, #ffffff);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.1));
  border-radius: 16px;
  padding: 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.step-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9999px;
  background: rgba(134, 0, 125, 0.12);
  color: var(--primary-ink, #86007d);
  font-weight: 700;
  font-size: 0.95rem;
  font-variant-numeric: tabular-nums;
}

.step-title {
  font-size: 1.06rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0;
}

.step-text {
  font-size: 0.94rem;
  color: var(--text-muted, #475466);
  line-height: 1.55;
  margin: 0;
  max-width: 65ch;
}

/* Segurança e funcionamento (adaptado claro + escuro) */
.warning-banner {
  background: var(--warning-bg, #fffbeb);
  border: 1.5px solid var(--warning-border, #d97706);
  border-radius: 18px;
  padding: 1.6rem 1.75rem;
  margin-bottom: 2.75rem;
}

.warning-header {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 1rem;
}

.warning-icon {
  color: var(--warning-title, #92400e);
}

.warning-title {
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--warning-title, #92400e);
  margin: 0;
}

.warning-list {
  margin: 0;
  padding-left: 1.25rem;
  color: var(--warning-text, #78350f);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.warning-list li {
  font-size: 0.96rem;
  line-height: 1.6;
  max-width: 68ch;
}

.inline-link {
  color: var(--warning-link, #7c2d12);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* CTA final: Mapa primário + sugestão secundária */
.action-cta-card {
  background: var(--surface, #ffffff);
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.16));
  border-radius: 20px;
  padding: 2rem 1.75rem;
}

.action-cta-title {
  font-size: clamp(1.35rem, 2.8vw, 1.7rem);
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0 0 0.65rem;
}

.action-cta-desc {
  font-size: 1rem;
  color: var(--text-muted, #475466);
  max-width: 65ch;
  margin: 0 0 1.4rem;
  line-height: 1.6;
}

.action-cta-buttons {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  flex-wrap: wrap;
}

.btn-cta-primary {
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

.btn-cta-primary:hover {
  background: var(--primary-hover, #a8009d);
  transform: translateY(-1px);
}

.btn-cta-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 46px;
  padding: 0.75rem 1.35rem;
  border-radius: 9999px;
  background: transparent;
  color: var(--primary-ink, #86007d);
  border: 1.5px solid var(--primary-ink, #86007d);
  font-weight: 700;
  font-size: 0.94rem;
  text-decoration: none;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-cta-secondary:hover {
  background: rgba(134, 0, 125, 0.08);
}

/* Modo escuro: tintas terciárias oficiais do Manual da Marca */
:global([data-theme="dark"] .icon-circle) {
  background: rgba(246, 135, 212, 0.14);
}

:global([data-theme="dark"] .icon-circle.is-orange) {
  background: rgba(255, 217, 167, 0.14);
  color: #ffd9a7;
}

:global([data-theme="dark"] .icon-circle.is-green) {
  background: rgba(202, 248, 206, 0.14);
}

:global([data-theme="dark"] .icon-circle.is-blue) {
  background: rgba(208, 228, 255, 0.14);
}

:global([data-theme="dark"] .step-number) {
  background: rgba(246, 135, 212, 0.16);
}

:global([data-theme="dark"] .btn-cta-primary) {
  background: #f687d4;
  color: #0f121a;
}

:global([data-theme="dark"] .btn-cta-primary:hover) {
  background: #fbb8e6;
}

:global([data-theme="dark"] .btn-cta-secondary:hover) {
  background: rgba(246, 135, 212, 0.14);
}

@media (max-width: 760px) {
  .category-grid,
  .steps-grid,
  .after-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .info-card,
  .warning-banner,
  .action-cta-card {
    padding: 1.35rem 1.15rem;
  }

  .btn-cta-primary,
  .btn-cta-secondary {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .btn-cta-primary,
  .btn-cta-secondary {
    transition: none;
  }
}
</style>
