<template>
  <div class="orientacoes-page container">
    <!-- Botão Voltar para o Mapa Multei no topo da tela -->
    <div class="top-nav-bar">
      <NuxtLink :to="multeiRoute('/multei')" class="btn-back-multei" title="Voltar para o mapa interativo do Multei">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
          stroke-linecap="round" stroke-linejoin="round" class="back-icon" aria-hidden="true">
          <line x1="19" y1="12" x2="5" y2="12"></line>
          <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
        <span>Voltar para a página Multei</span>
      </NuxtLink>
    </div>

    <!-- Cabeçalho da página de orientações -->
    <MulteiBrandLogo />
    <header class="hero-header">
      <div class="badge-group">
        <span class="badge-pill">Guia de uso</span>
        <span class="badge-pill">Anônimo e gratuito</span>
      </div>
      <h1 class="page-title">
        Como usar o <span class="gradient-text">Multei</span>
      </h1>
      <p class="page-subtitle">
        Registre em poucos passos uma vaga PcD ocupada sem direito ou problemas de mobilidade urbana (calçadas esburacadas, falta de rampas etc.).
        Veja como tirar a foto certa e acompanhar o que acontece depois. O registro é anônimo e a sua privacidade é protegida.
      </p>
    </header>

    <!-- 1. O que é o Multei -->
    <section class="info-card" aria-labelledby="sec-about">
      <div class="info-card-header">
        <span class="info-icon" aria-hidden="true">🛡️</span>
        <div>
          <span class="section-tag">O projeto</span>
          <h2 id="sec-about" class="card-title">O que é o Multei?</h2>
        </div>
      </div>
      <p class="card-text">
        O <strong>Multei</strong> é um mapa colaborativo da ONG <strong>Vale PcD</strong>. Qualquer pessoa pode registrar
        o uso irregular de vagas exclusivas e os problemas de mobilidade urbana (calçadas esburacadas, falta de rampas etc.). Os registros viram dados públicos
        que ajudam a cobrar fiscalização e melhorias, <strong>sem expor ninguém</strong>.
      </p>
      <p class="card-text">
        Antes de qualquer foto aparecer no mapa, a nossa Inteligência Artificial <strong>desfoca automaticamente placas de
        veículos e rostos de pessoas</strong>. Você não precisa criar conta nem informar seus dados.
      </p>
      <p class="card-text">
        <strong>Importante:</strong> o Multei não aplica multas e não substitui a fiscalização oficial. Para pedir
        fiscalização na hora, procure o órgão de trânsito da sua cidade.
      </p>
    </section>

    <!-- 2. O que dá para registrar -->
    <section class="guide-section" aria-labelledby="sec-types">
      <div class="section-heading">
        <span class="section-tag">Tipos de ocorrência</span>
        <h2 id="sec-types" class="section-title">O que dá para registrar</h2>
      </div>
      <div class="category-grid">
        <div class="category-card">
          <span class="category-card-icon" aria-hidden="true">♿</span>
          <h3 class="step-title">Infração de trânsito</h3>
          <p class="step-text">
            Carro sem credencial em vaga exclusiva para pessoa com deficiência ou pessoa idosa, carro parado em área
            zebrada ou sobre a faixa de pedestres.
          </p>
        </div>
        <div class="category-card">
          <span class="category-card-icon" aria-hidden="true">🚧</span>
          <h3 class="step-title">Mobilidade urbana</h3>
          <p class="step-text">
            Calçada irregular ou quebrada, obstáculos no caminho, obras sem passagem segura, falta de rampa ou de outros
            itens de acessibilidade.
          </p>
        </div>
      </div>
    </section>

    <!-- 3. Passo a passo e foto ideal -->
    <section class="guide-section" aria-labelledby="sec-how-to">
      <div class="section-heading">
        <span class="section-tag">Passo a passo</span>
        <h2 id="sec-how-to" class="section-title">Como registrar uma ocorrência</h2>
      </div>

      <div class="steps-grid">
        <div class="step-card">
          <span class="step-number">1</span>
          <h3 class="step-title">Toque em “Registrar”</h3>
          <p class="step-text">
            No mapa, toque no botão roxo “Registrar” e escolha o tipo de ocorrência. A localização (GPS) só é pedida
            quando você toca em “Registrar” ou em “Ativar GPS”, nunca ao abrir a página.
          </p>
        </div>

        <div class="step-card">
          <span class="step-number">2</span>
          <h3 class="step-title">Tire ou envie a foto</h3>
          <p class="step-text">Use a câmera na hora ou escolha uma foto da galeria. Veja abaixo como fazer a foto ideal.</p>
        </div>

        <div class="step-card">
          <span class="step-number">3</span>
          <h3 class="step-title">Aguarde a análise</h3>
          <p class="step-text">Em poucos segundos, a IA confere a foto e desfoca placas e rostos.</p>
        </div>

        <div class="step-card">
          <span class="step-number">4</span>
          <h3 class="step-title">Confira o local e conclua</h3>
          <p class="step-text">
            Veja se o pino está no lugar certo (com o GPS ativo, ele já vem preenchido) e conclua. A ocorrência aparece
            no mapa.
          </p>
        </div>
      </div>
    </section>

    <section class="guide-section" aria-labelledby="sec-photo">
      <div class="photo-tip-box">
        <div class="photo-tip-badge"><span aria-hidden="true">📸</span> Dica de ouro</div>
        <h2 id="sec-photo" class="photo-tip-title">O que deve aparecer na foto?</h2>
        <p class="photo-tip-desc">
          A melhor foto mostra <strong>o problema e o contexto ao mesmo tempo</strong>. Em vagas, por exemplo, mostre o
          veículo estacionado <strong>junto com a placa de sinalização PcD ou a pintura no chão</strong>.
        </p>
        <div class="photo-comparison-grid">
          <div class="comparison-item is-good">
            <div class="comparison-status"><span aria-hidden="true">✅</span> Foto recomendada</div>
            <p>
              Mostra o carro ocupando a vaga <strong>e</strong> o símbolo de acessibilidade, no asfalto ou na placa ao
              fundo. Em mobilidade urbana, mostre o obstáculo e um pouco da rua em volta.
            </p>
          </div>
          <div class="comparison-item is-bad">
            <div class="comparison-status"><span aria-hidden="true">⚠️</span> Foto que pode ser recusada</div>
            <p>
              Foto muito fechada, só no para-choque ou no vidro, sem mostrar que o local é uma vaga reservada. Fotos
              escuras ou tremidas também dificultam a análise.
            </p>
          </div>
        </div>
        <div class="second-photo-tip-card">
          <div class="comparison-status"><span aria-hidden="true">➕</span> Segunda foto (infração de trânsito)</div>
          <p>
            Se a 1ª foto mostra só a <strong>traseira do carro</strong> (exceto motos), toque em
            <strong>“<span aria-hidden="true">➕</span> Adicionar outra”</strong> e fotografe a <strong>frente, mostrando o
            painel sem a credencial</strong>. Isso dá mais credibilidade à ocorrência.
          </p>
          <p class="mt-2">
            As duas fotos precisam ser de <strong>ângulos diferentes</strong> e mostrar a <strong>placa legível</strong>.
            A IA confere se é o mesmo veículo e depois desfoca placas e rostos. Esses dados <strong>não são salvos</strong>.
          </p>
        </div>
      </div>
    </section>

    <!-- 4. Depois do registro -->
    <section class="guide-section" aria-labelledby="sec-after">
      <div class="section-heading">
        <span class="section-tag">Depois do registro</span>
        <h2 id="sec-after" class="section-title">Acompanhe e ajude a manter o mapa certo</h2>
      </div>
      <div class="steps-grid">
        <div class="step-card">
          <span class="category-card-icon" aria-hidden="true">✅</span>
          <h3 class="step-title">Problema resolvido</h3>
          <p class="step-text">
            Passou por um problema de mobilidade urbana que já foi consertado? Abra a ocorrência, toque em “Problema
            resolvido” e envie uma foto atual do local. A correção é confirmada pelo órgão responsável ou pela moderação.
          </p>
        </div>
        <div class="step-card">
          <span class="category-card-icon" aria-hidden="true">📬</span>
          <h3 class="step-title">Me avise quando resolver</h3>
          <p class="step-text">
            Nas ocorrências de mobilidade urbana, deixe seu e-mail e receba <strong>um único aviso</strong> quando o
            problema for resolvido. O e-mail é guardado de forma protegida e apagado logo depois do aviso.
          </p>
        </div>
        <div class="step-card">
          <span class="category-card-icon" aria-hidden="true">🚩</span>
          <h3 class="step-title">Reportar ocorrência</h3>
          <p class="step-text">
            Viu uma placa ou um rosto sem desfoque, um registro duplicado ou um endereço errado? Abra a ocorrência e
            toque em “Reportar ocorrência”. Em casos de privacidade, a foto fica oculta até a moderação revisar.
          </p>
        </div>
      </div>
    </section>

    <!-- 5. Bom saber -->
    <section class="warning-banner" aria-labelledby="sec-limits">
      <div class="warning-header">
        <span class="warning-icon" aria-hidden="true">💡</span>
        <div>
          <span class="warning-tag">Bom saber</span>
          <h2 id="sec-limits" class="warning-title">Segurança e funcionamento</h2>
        </div>
      </div>

      <ul class="warning-list">
        <li>
          <strong>Sua segurança vem primeiro:</strong> não aborde nem discuta com motoristas e não se coloque em risco
          para tirar a foto. Fotografe de um lugar seguro.
        </li>
        <li>
          <strong>A IA pode errar:</strong> às vezes uma foto válida é recusada ou a análise demora um pouco mais. Se
          isso acontecer, tente de outro ângulo, com mais luz e mostrando a sinalização.
        </li>
        <li>
          <strong>Por que aparece anúncio:</strong> a análise das fotos por IA tem custo. Para manter o Multei gratuito,
          um anúncio curto pode aparecer entre um registro e outro, nunca no meio de um registro comum.
        </li>
        <li>
          <strong>Tem direito à vaga e ainda não tem a credencial?</strong>{{ ' ' }}
          <NuxtLink :to="multeiRoute('/multei/credencial')" class="inline-link">Veja como pedir a credencial de estacionamento no seu estado</NuxtLink>.
        </li>
      </ul>
    </section>

    <!-- 6. Fale com a gente -->
    <section class="feedback-cta-card" aria-labelledby="sec-feedback">
      <div class="feedback-content">
        <span class="feedback-badge"><span aria-hidden="true">💬</span> Sua opinião constrói o Multei</span>
        <h2 id="sec-feedback" class="feedback-title">Encontrou um erro ou tem uma sugestão?</h2>
        <p class="feedback-desc">
          Conte para a gente o que funcionou, o que deu errado e o que podemos melhorar. O formulário é rápido e
          <strong>100% anônimo</strong>.
        </p>
        <div class="feedback-actions">
          <a
            href="https://forms.gle/NiC1PMVnJEdXajjs8"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-feedback-form"
          >
            <span><span aria-hidden="true">📝</span> Enviar sugestão anônima</span>
            <NewWindowIcon />
            <span class="sr-only">(abre em nova aba)</span>
          </a>

          <NuxtLink :to="multeiRoute('/multei')" class="btn-return-secondary">
            Voltar para o mapa
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { resolveMulteiRoutePath } from '~/utils/multeiStandalone';

const route = useRoute();
const multeiRoute = (target) => resolveMulteiRoutePath(target, route.path);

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
.orientacoes-page {
  max-width: 920px;
  margin: 0 auto;
  padding: 2rem 1.25rem 4.5rem;
}

.top-nav-bar {
  margin-bottom: 2rem;
}

.btn-back-multei {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  background: var(--surface, #ffffff);
  color: var(--primary, #86007D);
  font-weight: 700;
  font-size: 0.95rem;
  padding: 0.65rem 1.25rem;
  border-radius: 9999px;
  text-decoration: none;
  border: 1.5px solid rgba(134, 0, 125, 0.25);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
  transition: all 0.2s ease;
}

.btn-back-multei:hover {
  background: var(--primary, #86007D);
  color: #ffffff;
  transform: translateX(-3px);
  box-shadow: 0 6px 16px rgba(134, 0, 125, 0.25);
}

.back-icon {
  width: 18px;
  height: 18px;
}

.hero-header {
  text-align: center;
  margin-bottom: 2.5rem;
}

.badge-group {
  display: flex;
  justify-content: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.badge-pill {
  display: inline-block;
  background: rgba(134, 0, 125, 0.1);
  color: var(--primary, #86007D);
  font-weight: 700;
  font-size: 0.78rem;
  padding: 0.35rem 0.9rem;
  border-radius: 9999px;
  text-transform: uppercase;
  letter-spacing: 0.6px;
}

/* Tipos de ocorrência */
.category-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1rem;
}

.category-card {
  background: var(--surface, #ffffff);
  border: 1px solid rgba(134, 0, 125, 0.16);
  border-left: 5px solid var(--primary, #86007D);
  border-radius: 14px;
  padding: 1.25rem 1.3rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
}

.category-card-icon {
  display: block;
  font-size: 1.7rem;
  line-height: 1;
  margin-bottom: 0.6rem;
}

.inline-link {
  color: #78350f;
  font-weight: 800;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.inline-link:hover {
  text-decoration-thickness: 2px;
}

.page-title {
  font-size: clamp(1.9rem, 4vw, 2.65rem);
  font-weight: 800;
  color: var(--text, #1e293b);
  line-height: 1.2;
  margin-bottom: 1rem;
}

.gradient-text {
  background: linear-gradient(135deg, var(--primary, #86007D), #bf4848);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.page-subtitle {
  font-size: 1.08rem;
  color: var(--text-muted, #475466);
  max-width: 720px;
  margin: 0 auto;
  line-height: 1.65;
}

/* Card Sobre o Multei */
.info-card {
  background: var(--surface, #ffffff);
  border: 1px solid rgba(134, 0, 125, 0.16);
  border-radius: 18px;
  padding: 1.75rem 2rem;
  margin-bottom: 3rem;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.04);
}

.info-card-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
}

.info-icon {
  font-size: 2.2rem;
  line-height: 1;
}

.section-tag {
  display: block;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  color: var(--primary, #86007D);
  margin-bottom: 0.15rem;
}

.card-title {
  font-size: 1.45rem;
  font-weight: 800;
  color: var(--text, #1e293b);
  margin: 0;
}

.card-text {
  font-size: 1rem;
  color: var(--text-muted, #475569);
  line-height: 1.65;
  margin-bottom: 0.85rem;
}

.card-text:last-child {
  margin-bottom: 0;
}

/* Seção Como Utilizar & Foto Ideal */
.guide-section {
  margin-bottom: 3rem;
}

.section-heading {
  margin-bottom: 1.5rem;
}

.section-title {
  font-size: 1.55rem;
  font-weight: 800;
  color: var(--text, #1e293b);
  margin-bottom: 0.45rem;
}

.section-desc {
  font-size: 1rem;
  color: var(--text-muted, #475466);
  line-height: 1.55;
}

.photo-tip-box {
  background: linear-gradient(135deg, rgba(134, 0, 125, 0.05), rgba(191, 72, 72, 0.05));
  border: 2px solid rgba(134, 0, 125, 0.25);
  border-radius: 18px;
  padding: 1.75rem;
  margin-bottom: 2rem;
}

.photo-tip-badge {
  display: inline-block;
  background: var(--primary, #86007D);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.78rem;
  padding: 0.3rem 0.85rem;
  border-radius: 9999px;
  margin-bottom: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.photo-tip-title {
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--text, #1e293b);
  margin-bottom: 0.5rem;
}

.photo-tip-desc {
  font-size: 1.02rem;
  color: var(--text, #334155);
  line-height: 1.6;
  margin-bottom: 1.25rem;
}

.photo-comparison-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1rem;
}

.comparison-item {
  padding: 1.1rem 1.25rem;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid rgba(0, 0, 0, 0.08);
}

.comparison-item.is-good {
  border-left: 5px solid #16a34a;
}

.comparison-item.is-bad {
  border-left: 5px solid #f59e0b;
}

.comparison-status {
  font-weight: 800;
  font-size: 0.92rem;
  margin-bottom: 0.4rem;
  color: var(--text, #1e293b);
}

.comparison-item p {
  font-size: 0.92rem;
  color: var(--text-muted, #475569);
  line-height: 1.5;
  margin: 0;
}

.second-photo-tip-card {
  margin-top: 1rem;
  padding: 1.15rem 1.25rem;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid rgba(134, 0, 125, 0.16);
  border-left: 5px solid var(--primary, #86007D);
}

.second-photo-tip-card p {
  font-size: 0.92rem;
  color: var(--text-muted, #475569);
  line-height: 1.55;
  margin: 0;
}

.second-photo-tip-card p.mt-2 {
  margin-top: 0.55rem;
}

/* Passos em Cards */
.steps-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.step-card {
  background: var(--surface, #ffffff);
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 14px;
  padding: 1.35rem 1.2rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
}

.step-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(134, 0, 125, 0.12);
  color: var(--primary, #86007D);
  font-weight: 800;
  font-size: 0.95rem;
  margin-bottom: 0.75rem;
}

.step-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text, #1e293b);
  margin-bottom: 0.4rem;
}

.step-text {
  font-size: 0.9rem;
  color: var(--text-muted, #475466);
  line-height: 1.5;
  margin: 0;
}

/* Quadro "Bom saber" (segurança e funcionamento) */
.warning-banner {
  background: #fffbeb;
  border: 1.5px solid #fde68a;
  border-radius: 18px;
  padding: 1.75rem 2rem;
  margin-bottom: 3rem;
}

.warning-header {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  margin-bottom: 1.1rem;
}

.warning-icon {
  font-size: 2rem;
  line-height: 1;
}

.warning-tag {
  display: block;
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: #b45309;
}

.warning-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: #92400e;
  margin: 0;
}

.warning-list {
  margin: 0;
  padding-left: 1.25rem;
  color: #78350f;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.warning-list li {
  font-size: 0.96rem;
  line-height: 1.6;
}

/* Card de Feedback Anônimo */
.feedback-cta-card {
  background: linear-gradient(135deg, #1e293b, #0f172a);
  color: #ffffff;
  border-radius: 20px;
  padding: 2.5rem 2rem;
  text-align: center;
  box-shadow: 0 16px 36px rgba(15, 23, 42, 0.22);
}

.feedback-badge {
  display: inline-block;
  background: rgba(255, 255, 255, 0.14);
  color: #f8fafc;
  font-weight: 700;
  font-size: 0.8rem;
  padding: 0.35rem 0.95rem;
  border-radius: 9999px;
  margin-bottom: 1rem;
}

.feedback-title {
  font-size: clamp(1.45rem, 3vw, 1.85rem);
  font-weight: 800;
  color: #ffffff;
  margin-bottom: 0.75rem;
}

.feedback-desc {
  font-size: 1.02rem;
  color: #cbd5e1;
  max-width: 640px;
  margin: 0 auto 1.85rem;
  line-height: 1.65;
}

.feedback-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.btn-feedback-form {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  background: linear-gradient(135deg, var(--primary, #86007D), #bf4848);
  color: #ffffff;
  font-weight: 800;
  font-size: 1rem;
  padding: 0.95rem 1.6rem;
  border-radius: 9999px;
  text-decoration: none;
  box-shadow: 0 10px 25px rgba(134, 0, 125, 0.45);
  transition: all 0.25s ease;
}

.btn-feedback-form:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 30px rgba(134, 0, 125, 0.6);
  filter: brightness(1.06);
}

.external-icon {
  width: 18px;
  height: 18px;
}

.btn-return-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.95rem;
  padding: 0.95rem 1.4rem;
  border-radius: 9999px;
  text-decoration: none;
  border: 1px solid rgba(255, 255, 255, 0.25);
  transition: all 0.2s ease;
}

.btn-return-secondary:hover {
  background: rgba(255, 255, 255, 0.2);
}

@media (max-width: 640px) {
  .orientacoes-page {
    padding: 1.25rem 1rem 3rem;
  }
  .info-card,
  .photo-tip-box,
  .warning-banner,
  .feedback-cta-card {
    padding: 1.35rem 1.15rem;
  }
  .btn-feedback-form,
  .btn-return-secondary {
    width: 100%;
    justify-content: center;
  }
}
</style>
