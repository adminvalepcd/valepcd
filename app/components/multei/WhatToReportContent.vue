<template>
  <div class="what-to-report-doc" :class="{ 'is-expanded-page': expandAll }">
    <header class="what-to-report-header">
      <component :is="titleTag" :id="titleId" class="what-to-report-title">O que posso registrar?</component>
      <p class="what-to-report-intro">
        No Multei você registra dois tipos de ocorrência: <strong>infrações de trânsito</strong> que desrespeitam o
        espaço de pessoas com deficiência ou pessoas idosas e <strong>problemas de mobilidade urbana</strong> que
        bloqueiam rotas acessíveis. Veja exemplos de cada tipo e a base legal:
      </p>
    </header>

    <!-- 1. Infrações de trânsito -->
    <section class="what-to-report-section" aria-labelledby="what-to-report-traffic-title">
      <component :is="sectionTag" id="what-to-report-traffic-title" class="what-to-report-section-title is-traffic">
        <span class="what-to-report-section-icon">
          <MulteiIcon name="car" :size="17" />
        </span>
        Infrações de trânsito
      </component>

      <div v-if="expandAll" class="what-to-report-grid">
        <article v-for="(item, idx) in trafficItems" :key="item.title" class="report-static-card">
          <div class="report-static-head">
            <span class="report-summary-number" aria-hidden="true">{{ idx + 1 }}</span>
            <h3 class="report-summary-heading">{{ item.title }}</h3>
          </div>
          <div class="report-static-body">
            <p><strong>O que é:</strong> {{ item.what }}</p>
            <p><strong>Por que atrapalha:</strong> {{ item.why }}</p>
            <p class="report-legal-inline"><strong>Base legal:</strong> {{ item.legal }}</p>
          </div>
        </article>
      </div>

      <div v-else class="what-to-report-accordion">
        <details
          v-for="(item, idx) in trafficItems"
          :key="item.title"
          class="report-summary-card"
          :open="idx === 0"
        >
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">{{ idx + 1 }}</span>
            <span class="report-summary-heading">{{ item.title }}</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> {{ item.what }}</p>
            <p><strong>Por que atrapalha:</strong> {{ item.why }}</p>
            <p class="report-legal-inline"><strong>Base legal:</strong> {{ item.legal }}</p>
          </div>
        </details>
      </div>
    </section>

    <!-- 2. Mobilidade urbana -->
    <section class="what-to-report-section" aria-labelledby="what-to-report-urban-title">
      <component :is="sectionTag" id="what-to-report-urban-title" class="what-to-report-section-title is-urban">
        <span class="what-to-report-section-icon">
          <MulteiIcon name="alert-triangle" :size="17" />
        </span>
        Mobilidade urbana
      </component>

      <div v-if="expandAll" class="what-to-report-grid">
        <article v-for="(item, idx) in urbanItems" :key="item.title" class="report-static-card">
          <div class="report-static-head">
            <span class="report-summary-number" aria-hidden="true">{{ idx + 1 }}</span>
            <h3 class="report-summary-heading">{{ item.title }}</h3>
          </div>
          <div class="report-static-body">
            <p><strong>O que é:</strong> {{ item.what }}</p>
            <p><strong>Por que atrapalha:</strong> {{ item.why }}</p>
          </div>
        </article>
      </div>

      <div v-else class="what-to-report-accordion">
        <details
          v-for="(item, idx) in urbanItems"
          :key="item.title"
          class="report-summary-card"
        >
          <summary class="report-summary-trigger">
            <span class="report-summary-number" aria-hidden="true">{{ idx + 1 }}</span>
            <span class="report-summary-heading">{{ item.title }}</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p><strong>O que é:</strong> {{ item.what }}</p>
            <p><strong>Por que atrapalha:</strong> {{ item.why }}</p>
          </div>
        </details>
      </div>

      <p class="what-to-report-section-note">
        <strong>Referências:</strong> Lei Brasileira de Inclusão (Lei nº 13.146/2015) e normas de acessibilidade da
        ABNT (NBR 9050 e NBR 16537).
      </p>
    </section>

    <!-- 3. Dúvidas frequentes -->
    <section class="what-to-report-section" aria-labelledby="what-to-report-faq-title">
      <component :is="sectionTag" id="what-to-report-faq-title" class="what-to-report-section-title is-faq">
        <span class="what-to-report-section-icon">
          <MulteiIcon name="help" :size="17" />
        </span>
        Dúvidas frequentes
      </component>

      <div v-if="expandAll" class="what-to-report-faq-list">
        <article v-for="faq in faqItems" :key="faq.question" class="report-faq-item">
          <h3 class="report-faq-question">{{ faq.question }}</h3>
          <p v-for="(paragraph, pIdx) in faq.answers" :key="pIdx" class="report-faq-answer">
            <strong v-if="paragraph.lead">{{ paragraph.lead }}</strong>{{ paragraph.lead ? ' ' : '' }}{{ paragraph.text }}
          </p>
        </article>
      </div>

      <div v-else class="what-to-report-accordion">
        <details
          v-for="(faq, idx) in faqItems"
          :key="faq.question"
          class="report-summary-card"
          :open="idx === 0"
        >
          <summary class="report-summary-trigger">
            <span class="report-summary-heading">{{ faq.question }}</span>
            <MulteiIcon name="chevron-down" :size="18" class="report-summary-chevron" />
          </summary>
          <div class="report-summary-body">
            <p v-for="(paragraph, pIdx) in faq.answers" :key="pIdx">
              <strong v-if="paragraph.lead">{{ paragraph.lead }}</strong>{{ paragraph.lead ? ' ' : '' }}{{ paragraph.text }}
            </p>
          </div>
        </details>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import MulteiIcon from './MulteiIcon.vue';

// Conteúdo do guia "O que posso registrar?": usado no pop-up/modal do mapa (título h2, acordeão compacto)
// e na página /multei/o-que-registrar (título h1, expandAll=true para leitura direta e Ctrl+F).
const props = withDefaults(
  defineProps<{
    headingLevel?: number;
    titleId?: string;
    expandAll?: boolean;
  }>(),
  {
    headingLevel: 1,
    titleId: 'what-to-report-title',
    expandAll: false
  }
);

const titleTag = computed(() => (props.headingLevel === 2 ? 'h2' : 'h1'));
const sectionTag = computed(() => (props.headingLevel === 2 ? 'h3' : 'h2'));

const trafficItems = [
  {
    title: 'Vaga exclusiva sem credencial',
    what: 'veículos estacionados nas vagas reservadas para pessoas com deficiência ou pessoas idosas sem exibir a credencial oficial no painel.',
    why: 'tira o direito de quem realmente precisa de um espaço mais largo e próximo aos acessos.',
    legal: 'Art. 181, inciso XX do Código de Trânsito Brasileiro (CTB).'
  },
  {
    title: 'Bloqueio de calçadas e faixas de pedestres',
    what: 'carros ou motos parados sobre o passeio público ou em cima das faixas de travessia.',
    why: 'interrompe a rota acessível e obriga pessoas que usam cadeira de rodas, pessoas cegas ou com mobilidade reduzida a desviar pelo asfalto, correndo risco de atropelamento.',
    legal: 'Art. 181, inciso VIII do CTB.'
  },
  {
    title: 'Obstrução de rampas e esquinas',
    what: 'veículos estacionados a menos de 5 metros do alinhamento da via (nas esquinas), onde ficam as rampas de acessibilidade.',
    why: 'impede a transição segura entre a calçada e a rua.',
    legal: 'Art. 181, inciso I do CTB.'
  },
  {
    title: 'Invasão de ilhas e refúgios',
    what: 'veículos parados nas áreas de segurança no meio de avenidas e vias largas.',
    why: 'elimina a área de descanso e proteção essencial para quem se locomove mais devagar e precisa fazer a travessia em duas etapas.',
    legal: 'Art. 181, inciso VIII do CTB.'
  }
];

const urbanItems = [
  {
    title: 'Calçadas quebradas, buracos e desníveis',
    what: 'piso solto ou afundado, buracos, raízes expostas e degraus no meio do passeio.',
    why: 'pode travar rodas de cadeiras e andadores e causar quedas de pessoas cegas, idosas ou com mobilidade reduzida.'
  },
  {
    title: 'Obstáculos na rota acessível',
    what: 'postes, lixeiras, entulho, mesas, placas ou obras ocupando a faixa livre da calçada sem rota alternativa segura.',
    why: 'estreita ou bloqueia a passagem e obriga o desvio pela rua.'
  },
  {
    title: 'Rampas ausentes ou danificadas',
    what: 'travessias sem rebaixamento de calçada ou com rampas quebradas, íngremes demais ou bloqueadas.',
    why: 'impede que pessoas em cadeira de rodas subam ou desçam da calçada com segurança.'
  },
  {
    title: 'Piso tátil ausente ou danificado',
    what: 'sinalização tátil no piso faltando, solta, coberta ou levando a obstáculos.',
    why: 'pessoas cegas ou com baixa visão perdem a referência de direção e de alerta.'
  }
];

const faqItems = [
  {
    question: 'Multa em supermercado e shopping tem validade?',
    answers: [
      {
        lead: 'Sim, tem total validade.',
        text: 'Desde 2015, o Código de Trânsito Brasileiro (CTB) estabelece que estacionamentos de uso coletivo — como supermercados, shoppings, hospitais e faculdades — são considerados vias públicas para fins de fiscalização.'
      },
      {
        lead: 'A infração principal:',
        text: 'estacionar nas vagas reservadas para pessoas com deficiência ou pessoas idosas sem a credencial (Art. 181, XX). A multa é gravíssima e o veículo pode ser guinchado.'
      },
      {
        lead: 'Importante:',
        text: 'o Multei não emite multas oficiais nem substitui o órgão de trânsito — os registros geram dados públicos para apoiar a fiscalização. Para autuação no momento, acione o canal da sua cidade (como 156 ou Detran).'
      }
    ]
  },
  {
    question: 'O Multei aplica multa oficial ao motorista?',
    answers: [
      {
        lead: 'Não.',
        text: 'O Multei é uma ferramenta independente de mapeamento cidadão mantida pela ONG Vale PcD. Os registros ajudam a dar visibilidade aos pontos críticos e subsidiam órgãos públicos e prefeituras a direcionar fiscalização e obras de acessibilidade.'
      }
    ]
  },
  {
    question: 'Alguém descobre que fui eu quem tirou a foto? É seguro registrar?',
    answers: [
      {
        lead: 'O registro é 100% anônimo.',
        text: 'Você não precisa criar conta nem informar nome, telefone ou e-mail. Antes de publicar no mapa, a validação automática desfoca placas e rostos, e os metadados da foto não são expostos. Sempre fotografe de um local seguro e evite abordar motoristas.'
      }
    ]
  },
  {
    question: 'E se uma placa ou rosto aparecer sem desfoque na foto publicada?',
    answers: [
      {
        lead: 'Você pode reportar na hora.',
        text: 'Abra a ocorrência no mapa e toque em “Reportar ocorrência”. Em casos ligados à privacidade, a imagem fica oculta imediatamente até a revisão pela moderação.'
      }
    ]
  },
  {
    question: 'Posso atualizar o mapa quando uma calçada ou rampa for consertada?',
    answers: [
      {
        lead: 'Sim.',
        text: 'Nas ocorrências de mobilidade urbana, abra o ponto no mapa, toque em “Problema resolvido” e envie uma foto atual do local. Também é possível deixar seu e-mail para receber um único aviso quando o conserto for confirmado.'
      }
    ]
  }
];
</script>

<style scoped>
.what-to-report-doc {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

.what-to-report-header {
  display: flex;
  align-items: flex-start;
  flex-direction: column;
  gap: 0.75rem;
}

.what-to-report-title {
  font-size: clamp(1.7rem, 4vw, 2.45rem);
  font-weight: 700;
  color: var(--mp-text, #171c26);
  margin: 0;
  line-height: 1.18;
  text-wrap: balance;
}

.what-to-report-intro {
  font-size: 1.02rem;
  line-height: 1.65;
  color: var(--mp-text-muted, #475466);
  margin: 0;
  max-width: 68ch;
}

.what-to-report-section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.what-to-report-section-title {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin: 0;
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--mp-text, #171c26);
}

.what-to-report-section-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 10px;
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.12));
  color: var(--mp-primary-ink, #86007d);
  flex-shrink: 0;
}

.what-to-report-section-title.is-urban .what-to-report-section-icon {
  background: var(--mp-warn-bg, rgba(200, 120, 68, 0.16));
  color: var(--mp-warn-fg, #9a3412);
}

.what-to-report-section-title.is-faq .what-to-report-section-icon {
  background: var(--mp-info-bg, rgba(107, 146, 200, 0.18));
  color: var(--mp-info-fg, #1e40af);
}

/* Modo página dedicada (expandAll=true): grade aberta e direta sem exigir 8 cliques */
.what-to-report-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.report-static-card {
  background: var(--mp-surface, #ffffff);
  border: 1px solid var(--mp-border, rgba(15, 23, 42, 0.12));
  border-radius: 16px;
  padding: 1.3rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.report-static-head {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
}

.report-static-body {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  color: var(--mp-text-muted, #475466);
  font-size: 0.94rem;
  line-height: 1.6;
}

.report-static-body p {
  margin: 0;
  max-width: 65ch;
}

.report-static-body strong {
  color: var(--mp-text, #171c26);
}

/* Lista editorial de FAQs na página dedicada (sem caixas aninhadas) */
.what-to-report-faq-list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--mp-border, rgba(15, 23, 42, 0.12));
}

.report-faq-item {
  padding: 1.2rem 0;
  border-bottom: 1px solid var(--mp-border, rgba(15, 23, 42, 0.12));
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.report-faq-question {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 700;
  color: var(--mp-text, #171c26);
  line-height: 1.35;
}

.report-faq-answer {
  margin: 0;
  font-size: 0.96rem;
  line-height: 1.65;
  color: var(--mp-text-muted, #475466);
  max-width: 68ch;
}

.report-faq-answer strong {
  color: var(--mp-text, #171c26);
}

/* Modo acordeão (pop-up/modal do mapa) */
.what-to-report-accordion {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.report-summary-card {
  background: var(--mp-surface, #ffffff);
  border: 1.5px solid var(--mp-border, rgba(15, 23, 42, 0.12));
  border-radius: 16px;
  overflow: hidden;
  transition: border-color 0.2s ease;
}

.report-summary-card[open] {
  border-color: var(--mp-primary, #86007d);
}

.report-summary-trigger {
  list-style: none;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  min-height: 52px;
  padding: 0.85rem 1.1rem;
  cursor: pointer;
  user-select: none;
  font-weight: 700;
  color: var(--mp-text, #171c26);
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
  width: 28px;
  height: 28px;
  border-radius: 9999px;
  background: var(--mp-primary-soft, rgba(134, 0, 125, 0.12));
  color: var(--mp-primary-ink, #86007d);
  font-size: 0.86rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.report-summary-card[open] .report-summary-number {
  background: var(--mp-primary, #86007d);
  color: var(--mp-primary-on, #ffffff);
}

.report-summary-heading {
  flex: 1;
  margin: 0;
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--mp-text, #171c26);
  line-height: 1.35;
}

.report-summary-chevron {
  color: var(--mp-text-muted, #64748b);
  flex-shrink: 0;
  transition: transform 0.2s ease, color 0.2s ease;
}

.report-summary-card[open] .report-summary-chevron {
  transform: rotate(180deg);
  color: var(--mp-primary-ink, #86007d);
}

.report-summary-body {
  padding: 0 1.1rem 1.1rem 3.55rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  color: var(--mp-text-muted, #334155);
  font-size: 0.94rem;
  line-height: 1.55;
}

.report-summary-body strong {
  color: var(--mp-text, #171c26);
}

.report-summary-body p {
  margin: 0;
  max-width: 65ch;
}

/* Base legal como linha discreta integrada (sem caixa aninhada dentro do cartão) */
.report-legal-inline {
  padding-top: 0.5rem;
  margin-top: 0.15rem;
  border-top: 1px solid var(--mp-border, rgba(15, 23, 42, 0.1));
  font-size: 0.88rem;
  color: var(--mp-text, #171c26);
}

.what-to-report-section-note {
  margin: 0;
  padding: 0.85rem 1.05rem;
  border-radius: 12px;
  background: var(--mp-surface-subtle, #f1f5f9);
  border: 1px solid var(--mp-border, rgba(15, 23, 42, 0.1));
  color: var(--mp-text, #171c26);
  font-size: 0.9rem;
  line-height: 1.55;
  max-width: 68ch;
}

/* Dentro do pop-up do mapa (720px), preenche a largura do modal sem sobra à direita */
.what-to-report-doc:not(.is-expanded-page) .what-to-report-intro,
.what-to-report-doc:not(.is-expanded-page) .report-summary-body p,
.what-to-report-doc:not(.is-expanded-page) .what-to-report-section-note {
  max-width: none;
}

@media (max-width: 760px) {
  .what-to-report-grid {
    grid-template-columns: minmax(0, 1fr);
  }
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
