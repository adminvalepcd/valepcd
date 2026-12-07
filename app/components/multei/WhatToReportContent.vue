<template>
  <div class="what-to-report-doc">
    <header class="what-to-report-header">
      <component :is="titleTag" :id="titleId" class="what-to-report-title">O que posso registrar?</component>
      <p class="what-to-report-intro">
        No Multei você registra dois tipos de ocorrência: <strong>infrações de trânsito</strong> que desrespeitam o
        espaço de pessoas com deficiência e <strong>problemas de mobilidade urbana</strong> que bloqueiam rotas
        acessíveis. Veja exemplos de cada tipo:
      </p>
    </header>

    <section class="what-to-report-section" aria-labelledby="what-to-report-traffic-title">
      <component :is="sectionTag" id="what-to-report-traffic-title" class="what-to-report-section-title is-traffic">
        <span class="what-to-report-section-icon">
          <MulteiIcon name="car" :size="17" />
        </span>
        Infrações de trânsito
      </component>
      <div class="what-to-report-accordion">
        <details class="report-summary-card" open>
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">1</span>
            <span class="report-summary-heading">Vaga exclusiva sem credencial</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> veículos estacionados nas vagas reservadas sem exibir a credencial oficial no
              painel.</p>
            <p><strong>Por que atrapalha:</strong> tira o direito de quem realmente precisa de um espaço mais largo e
              próximo aos acessos.</p>
            <p class="report-legal-base"><strong>Base legal:</strong> Art. 181, inciso XX do Código de Trânsito
              Brasileiro (CTB).</p>
          </div>
        </details>

        <details class="report-summary-card">
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">2</span>
            <span class="report-summary-heading">Bloqueio de calçadas e faixas de pedestres</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> carros ou motos parados sobre o passeio público ou em cima das faixas de
              travessia.</p>
            <p><strong>Por que atrapalha:</strong> interrompe a rota acessível e obriga pessoas que usam cadeira de
              rodas, pessoas cegas ou com mobilidade reduzida a desviar pelo asfalto, correndo risco de atropelamento.
            </p>
            <p class="report-legal-base"><strong>Base legal:</strong> Art. 181, inciso VIII do CTB.</p>
          </div>
        </details>

        <details class="report-summary-card">
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">3</span>
            <span class="report-summary-heading">Obstrução de rampas e esquinas</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> veículos estacionados a menos de 5 metros do alinhamento da via (nas esquinas),
              onde ficam as rampas de acessibilidade.</p>
            <p><strong>Por que atrapalha:</strong> impede a transição segura entre a calçada e a rua.</p>
            <p class="report-legal-base"><strong>Base legal:</strong> Art. 181, inciso I do CTB.</p>
          </div>
        </details>

        <details class="report-summary-card">
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">4</span>
            <span class="report-summary-heading">Invasão de ilhas e refúgios</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> veículos parados nas áreas de segurança no meio de avenidas e vias largas.</p>
            <p><strong>Por que atrapalha:</strong> elimina a área de descanso e proteção essencial para quem se locomove
              mais devagar e precisa fazer a travessia em duas etapas.</p>
            <p class="report-legal-base"><strong>Base legal:</strong> Art. 181, inciso VIII do CTB.</p>
          </div>
        </details>
      </div>
    </section>

    <section class="what-to-report-section" aria-labelledby="what-to-report-urban-title">
      <component :is="sectionTag" id="what-to-report-urban-title" class="what-to-report-section-title is-urban">
        <span class="what-to-report-section-icon">
          <MulteiIcon name="alert-triangle" :size="17" />
        </span>
        Mobilidade urbana
      </component>
      <div class="what-to-report-accordion">
        <details class="report-summary-card">
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">1</span>
            <span class="report-summary-heading">Calçadas quebradas, buracos e desníveis</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> piso solto ou afundado, buracos, raízes expostas e degraus no meio do passeio.</p>
            <p><strong>Por que atrapalha:</strong> pode travar rodas de cadeiras e andadores e causar quedas de pessoas
              cegas, idosas ou com mobilidade reduzida.</p>
          </div>
        </details>

        <details class="report-summary-card">
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">2</span>
            <span class="report-summary-heading">Obstáculos na rota acessível</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> postes, lixeiras, entulho, mesas, placas ou obras ocupando a faixa livre da
              calçada sem rota alternativa segura.</p>
            <p><strong>Por que atrapalha:</strong> estreita ou bloqueia a passagem e obriga o desvio pela rua.</p>
          </div>
        </details>

        <details class="report-summary-card">
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">3</span>
            <span class="report-summary-heading">Rampas ausentes ou danificadas</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> travessias sem rebaixamento de calçada ou com rampas quebradas, íngremes demais
              ou bloqueadas.</p>
            <p><strong>Por que atrapalha:</strong> impede que pessoas em cadeira de rodas subam ou desçam da calçada com
              segurança.</p>
          </div>
        </details>

        <details class="report-summary-card">
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">4</span>
            <span class="report-summary-heading">Piso tátil ausente ou danificado</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> sinalização tátil no piso faltando, solta, coberta ou levando a obstáculos.</p>
            <p><strong>Por que atrapalha:</strong> pessoas cegas ou com baixa visão perdem a referência de direção e de
              alerta.</p>
          </div>
        </details>
      </div>
      <p class="report-legal-base what-to-report-section-note">
        <strong>Referências:</strong> Lei Brasileira de Inclusão (Lei nº 13.146/2015) e normas de acessibilidade da
        ABNT (NBR 9050 e NBR 16537).
      </p>
    </section>

    <section class="what-to-report-section" aria-labelledby="what-to-report-faq-title">
      <component :is="sectionTag" id="what-to-report-faq-title" class="what-to-report-section-title is-faq">
        <span class="what-to-report-section-icon">
          <MulteiIcon name="help" :size="17" />
        </span>
        Dúvidas frequentes
      </component>
      <div class="what-to-report-accordion">
        <details class="report-summary-card">
          <summary class="report-summary-trigger">
            <span class="report-summary-heading">Multa em supermercado e shopping tem validade?</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>Sim, tem total validade.</strong> Desde 2015, o Código de Trânsito Brasileiro (CTB) estabelece que
              estacionamentos de uso coletivo — como supermercados, shoppings, hospitais e faculdades — são considerados
              vias públicas para fins de fiscalização.</p>
            <p class="report-legal-base"><strong>A infração principal:</strong> estacionar nas vagas reservadas para
              pessoas com deficiência ou idosos sem a credencial (Art. 181, XX). A multa é gravíssima e o veículo pode ser
              guinchado.</p>
            <p><strong>Importante:</strong> o Multei não emite multas oficiais nem substitui o órgão de trânsito — os
              registros geram dados públicos para apoiar a fiscalização. Para autuação no momento, acione o canal da sua
              cidade (como 156 ou Detran).</p>
          </div>
        </details>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import MulteiIcon from './MulteiIcon.vue';

// Conteúdo do guia "O que posso registrar?": usado no modal do mapa (título h2)
// e na página /multei/o-que-registrar (título h1).
const props = defineProps({
  headingLevel: { type: Number, default: 1 },
  titleId: { type: String, default: 'what-to-report-title' }
});

const titleTag = computed(() => (props.headingLevel === 2 ? 'h2' : 'h1'));
const sectionTag = computed(() => (props.headingLevel === 2 ? 'h3' : 'h2'));
</script>

<style scoped>
.what-to-report-doc {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.what-to-report-header {
  display: flex;
  align-items: flex-start;
  flex-direction: column;
  gap: 0.65rem;
}

.what-to-report-title {
  font-size: clamp(1.55rem, 4vw, 2.1rem);
  font-weight: 800;
  color: var(--mp-text, #0f172a);
  margin: 0;
  line-height: 1.2;
}

.what-to-report-intro {
  font-size: 1rem;
  line-height: 1.6;
  color: var(--mp-text-muted, #475569);
  margin: 0;
}

.what-to-report-accordion {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.report-summary-card {
  background: var(--mp-surface, #ffffff);
  border: 1.5px solid var(--mp-border, rgba(15, 23, 42, 0.1));
  border-radius: 16px;
  overflow: hidden;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.report-summary-card[open] {
  border-color: var(--mp-primary, #86007d);
  box-shadow: 0 6px 18px rgba(134, 0, 125, 0.08);
}

.report-summary-trigger {
  list-style: none;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  min-height: 52px;
  padding: 0.9rem 1.15rem;
  cursor: pointer;
  user-select: none;
  font-weight: 700;
  color: var(--mp-text, #0f172a);
  transition: background-color 0.18s ease;
}

.report-summary-trigger::-webkit-details-marker {
  display: none;
}

.report-summary-trigger:hover {
  background: rgba(134, 0, 125, 0.04);
}

.report-summary-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(134, 0, 125, 0.12);
  color: var(--primary, #86007D);
  font-size: 0.88rem;
  font-weight: 800;
  flex-shrink: 0;
}

.report-summary-card[open] .report-summary-number {
  background: var(--primary, #86007D);
  color: #ffffff;
}

.report-summary-heading {
  flex: 1;
  font-size: 1rem;
  line-height: 1.35;
}

.report-summary-chevron {
  color: var(--mp-text-muted, #64748b);
  flex-shrink: 0;
  transition: transform 0.2s ease, color 0.2s ease;
}

.report-summary-card[open] .report-summary-chevron {
  transform: rotate(180deg);
  color: var(--mp-primary, #86007d);
}

.report-summary-body {
  padding: 0 1.15rem 1.15rem 3.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  color: var(--mp-text-muted, #334155);
  font-size: 0.94rem;
  line-height: 1.55;
}

.report-summary-body strong {
  color: var(--mp-text, #0f172a);
}

.report-summary-body p {
  margin: 0;
}

.report-legal-base {
  display: block;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  background: var(--mp-surface-subtle, #f1f5f9);
  color: var(--mp-text, #0f172a);
  font-size: 0.85rem;
  line-height: 1.5;
  border: 1px solid var(--mp-border, #cbd5e1);
}

.report-summary-body .report-legal-base {
  margin-top: 0.2rem;
}

.what-to-report-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.what-to-report-section-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--mp-text, #0f172a);
}

.what-to-report-section-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.1));
  color: var(--mp-primary-ink, #6b0064);
  flex-shrink: 0;
}

.what-to-report-section-title.is-urban .what-to-report-section-icon {
  background: var(--mp-warn-bg, #fef3c7);
  color: var(--mp-warn-fg, #854d0e);
}

.what-to-report-section-title.is-faq .what-to-report-section-icon {
  background: rgba(3, 105, 161, 0.14);
  color: var(--mp-info-fg, #075985);
}

.what-to-report-section-note {
  margin: 0;
}

@media (max-width: 640px) {
  .report-summary-body {
    padding: 0 1rem 1rem 1rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .report-summary-card,
  .report-summary-trigger,
  .report-summary-chevron {
    transition: none;
  }
}
</style>
