<template>
  <MulteiInfoShell active="credencial">
    <div class="credencial-body">
      <!-- Cabeçalho -->
      <header class="hero-header">
        <h1 class="page-title">
          Credencial de estacionamento para <span class="brand-accent">pessoa com deficiência</span>
        </h1>
        <p class="page-subtitle">Veja onde e como pedir no seu estado.</p>
        <p class="page-updated">Atualizado em {{ dataAtualizacao }}</p>
      </header>

      <!-- Seletor de estado (ação principal) -->
      <section class="selector-card" aria-labelledby="sec-estado">
        <h2 id="sec-estado" class="selector-title">Seu estado</h2>
        <label for="uf-select" class="selector-label">Escolha o estado onde você mora</label>
        <select
          id="uf-select"
          class="selector-input"
          :value="ufSelecionada"
          aria-describedby="uf-select-hint"
          @change="onChangeEstado"
        >
          <option value="">Selecione…</option>
          <option v-for="estado in estadosPorNome" :key="estado.uf" :value="estado.uf">
            {{ estado.nome }} ({{ estado.uf }})
          </option>
        </select>
        <p id="uf-select-hint" class="selector-hint">
          As informações abaixo mudam conforme o estado escolhido.
        </p>

        <!-- Anúncio para leitores de tela -->
        <p class="sr-only" role="status" aria-live="polite">{{ anuncio }}</p>

        <!-- Resultado: somente o estado escolhido -->
        <article
          v-if="estadoAtual"
          class="state-card"
          aria-labelledby="estado-titulo"
        >
          <header class="state-card-header">
            <span class="state-uf" aria-hidden="true">{{ estadoAtual.uf }}</span>
            <h3 id="estado-titulo" class="state-name">
              {{ estadoAtual.nome }}
            </h3>
          </header>

          <!-- Seletor rápido Capital vs. Outra cidade (evita morador do interior clicar no portal da capital) -->
          <div
            v-if="estadoAtual.uf !== 'DF'"
            class="city-scope-bar"
            role="group"
            :aria-label="`Onde você mora em ${estadoAtual.nome}`"
          >
            <button
              type="button"
              class="city-scope-btn"
              :class="{ 'is-active': cityScope === 'capital' }"
              :aria-pressed="cityScope === 'capital'"
              @click="cityScope = 'capital'"
            >
              Capital ({{ estadoAtual.capital }})
            </button>
            <button
              type="button"
              class="city-scope-btn"
              :class="{ 'is-active': cityScope === 'interior' }"
              :aria-pressed="cityScope === 'interior'"
              @click="cityScope = 'interior'"
            >
              Outra cidade de {{ estadoAtual.nome }}
            </button>
          </div>

          <div v-if="estadoAtual.uf !== 'DF' && cityScope === 'interior'" class="other-city">
            <h4 class="other-city-title">Mora em outra cidade de {{ estadoAtual.nome }}?</h4>
            <p>
              Procure o órgão de trânsito da <strong>prefeitura da sua cidade</strong> (no site da prefeitura ou na central de atendimento ao cidadão).
            </p>
            <p>
              Se a sua cidade não tiver órgão de trânsito próprio, quem emite é o <strong>{{ estadoAtual.detran }}</strong>.{{ estadoAtual.demaisExtra ? ` ${estadoAtual.demaisExtra}` : '' }}
            </p>
          </div>

          <template v-else>
            <dl class="state-details">
              <div class="state-detail-row">
                <dt>Na capital ({{ estadoAtual.capital }}), quem emite</dt>
                <dd>{{ estadoAtual.orgao }}</dd>
              </div>
              <div class="state-detail-row">
                <dt>Como pedir</dt>
                <dd>
                  <ul class="state-how-list">
                    <li v-for="(passo, idx) in estadoAtual.como" :key="idx">{{ passo }}</li>
                  </ul>
                </dd>
              </div>
              <div v-if="estadoAtual.obs" class="state-detail-row">
                <dt>Atenção</dt>
                <dd>{{ estadoAtual.obs }}</dd>
              </div>
            </dl>

            <a
              v-if="estadoAtual.link"
              :href="estadoAtual.link"
              class="btn-official"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{{ estadoAtual.linkLabel || 'Abrir site oficial' }}</span>
              <NewWindowIcon />
            </a>
            <p v-if="estadoAtual.link && estadoAtual.linkDica" class="link-hint">
              No site, procure por “credencial de estacionamento” ou “vaga especial”.
            </p>

            <div class="other-city">
              <h4 class="other-city-title">Mora em outra cidade de {{ estadoAtual.nome }}?</h4>
              <p v-if="estadoAtual.uf === 'DF'">O DETRAN-DF atende todo o Distrito Federal.</p>
              <template v-else>
                <p>
                  Procure o órgão de trânsito da <strong>prefeitura da sua cidade</strong> (no site da prefeitura ou na central de atendimento ao cidadão).
                </p>
                <p>
                  Se a sua cidade não tiver órgão de trânsito próprio, quem emite é o <strong>{{ estadoAtual.detran }}</strong>.{{ estadoAtual.demaisExtra ? ` ${estadoAtual.demaisExtra}` : '' }}
                </p>
              </template>
            </div>
          </template>

          <div class="state-actions">
            <button type="button" class="btn-secondary" @click="trocarEstado">Trocar estado</button>
            <button type="button" class="btn-secondary" @click="copiarLink">
              <MulteiIcon name="copy" :size="16" />
              <span>Copiar link deste estado</span>
            </button>
            <span class="copy-feedback" role="status" aria-live="polite">{{ copyFeedback }}</span>
          </div>
        </article>

        <p v-else class="state-empty">
          <MulteiIcon name="map-pin" :size="18" class="state-empty-icon" />
          <span>Escolha seu estado acima para ver quem emite a credencial e como pedir.</span>
        </p>
      </section>

      <!-- Índice -->
      <nav class="page-index" aria-label="Nesta página">
        <span class="page-index-label">Nesta página:</span>
        <ul>
          <li><a href="#sec-direito">Quem tem direito</a></li>
          <li><a href="#sec-como-pedir">Como pedir</a></li>
          <li><a href="#sec-regras">Regras de uso</a></li>
          <li><a href="#sec-base-legal" @click="openBaseLegal">Base legal</a></li>
        </ul>
      </nav>

      <!-- Quem tem direito -->
      <section class="info-card" aria-labelledby="sec-direito">
        <h2 id="sec-direito" class="card-title">Quem tem direito</h2>
        <p class="card-text">
          <strong>Pessoas com deficiência</strong>, sejam motoristas ou passageiras. A credencial é da <strong>pessoa</strong>, não do carro, e <strong>vale em todo o Brasil</strong>.
        </p>
        <ul class="card-list">
          <li><strong>Autismo (TEA):</strong> várias cidades também emitem a credencial para pessoas com Transtorno do Espectro Autista. Confirme no órgão da sua cidade.</li>
          <li><strong>Pessoas idosas (60 anos ou mais)</strong> têm outra credencial, própria para as vagas de idosos.</li>
        </ul>
      </section>

      <!-- Como pedir -->
      <section class="guide-section" aria-labelledby="sec-como-pedir">
        <h2 id="sec-como-pedir" class="section-title">Como pedir, em qualquer cidade</h2>
        <ol class="steps-list">
          <li class="step-card">
            <span class="step-number" aria-hidden="true">1</span>
            <div>
              <h3 class="step-title">Consiga o laudo médico</h3>
              <p class="step-text">
                Peça ao seu médico um laudo que descreva a condição, com o <strong>CID</strong> (código da doença) e o <strong>CRM</strong> (registro do médico). Algumas cidades têm modelo próprio de laudo ou fazem perícia.
              </p>
            </div>
          </li>
          <li class="step-card">
            <span class="step-number" aria-hidden="true">2</span>
            <div>
              <h3 class="step-title">Separe os documentos</h3>
              <p class="step-text">Documento com foto, CPF, comprovante de residência e o laudo.</p>
              <details class="docs-details">
                <summary>Ver a lista completa de documentos</summary>
                <ul class="card-list">
                  <li>Documento oficial com foto (RG, CIN ou CNH) e CPF. Para menores de idade, certidão de nascimento ou documento com foto.</li>
                  <li>Comprovante de residência recente na cidade (em geral, dos últimos 3 meses).</li>
                  <li>Laudo ou atestado médico recente, com CID, descrição da condição, carimbo, assinatura e CRM do médico.</li>
                  <li>Se outra pessoa fizer o pedido: documento com foto dela e procuração, termo de guarda, tutela ou curatela.</li>
                  <li>Para 2ª via por perda, furto ou roubo: boletim de ocorrência, em muitas cidades.</li>
                </ul>
                <p class="card-note">Cada cidade pode pedir algo a mais (formulário próprio, foto 3x4 ou perícia). Confira no site oficial antes de ir.</p>
              </details>
            </div>
          </li>
          <li class="step-card">
            <span class="step-number" aria-hidden="true">3</span>
            <div>
              <h3 class="step-title">Faça o pedido</h3>
              <p class="step-text">
                No órgão de trânsito da sua cidade (veja <a href="#sec-estado">Seu estado</a>), pelo site, aplicativo ou atendimento presencial.
              </p>
            </div>
          </li>
          <li class="step-card">
            <span class="step-number" aria-hidden="true">4</span>
            <div>
              <h3 class="step-title">Receba e use corretamente</h3>
              <p class="step-text">Deixe a credencial original sobre o painel, com a frente visível pelo para-brisa, sempre que usar a vaga. Fique atento à validade.</p>
            </div>
          </li>
        </ol>
      </section>

      <!-- Regras de uso -->
      <section class="warning-banner" aria-labelledby="sec-regras">
        <div class="warning-header">
          <MulteiIcon name="alert-triangle" :size="22" class="warning-icon" />
          <h2 id="sec-regras" class="warning-title">Regras de uso da credencial</h2>
        </div>
        <ul class="warning-list">
          <li><strong>É pessoal e intransferível.</strong> Só vale quando a pessoa com deficiência é a motorista ou está sendo transportada no veículo.</li>
          <li><strong>Deve ficar visível:</strong> a credencial original fica sobre o painel, com a frente voltada para cima.</li>
          <li><strong>Estacionar na vaga reservada sem a credencial</strong> é infração gravíssima: multa, pontos na CNH e possível remoção do veículo. O mesmo vale para credencial de outra pessoa ou vencida.</li>
          <li><strong>A validade</strong> vem impressa na credencial. Peça a renovação antes de vencer.</li>
          <li><strong>Zona Azul e estacionamento rotativo:</strong> a gratuidade depende da regra de cada cidade.</li>
        </ul>
      </section>

      <!-- Base legal (abre automaticamente ao clicar em "Base legal" no índice) -->
      <section class="legal-section" aria-labelledby="sec-base-legal">
        <h2 id="sec-base-legal" class="sr-only">Base legal</h2>
        <details
          class="legal-details"
          :open="legalDetailsOpen"
          @toggle="onToggleLegalDetails"
        >
          <summary>Base legal e aviso sobre as informações</summary>
          <ul class="card-list">
            <li><strong>Lei Brasileira de Inclusão</strong> (Lei nº 13.146/2015, art. 47): pelo menos 2% das vagas em vias públicas e estacionamentos de uso coletivo devem ser reservadas, e a credencial vale em todo o território nacional.</li>
            <li><strong>Resolução CONTRAN nº 965/2022</strong>: define quem tem direito, o modelo nacional da credencial e quem emite (órgão de trânsito do município ou, onde não houver, o DETRAN do estado).</li>
          </ul>
          <p class="card-note">
            As informações desta página foram reunidas em {{ dataAtualizacao }} a partir de fontes públicas e servem como orientação. Canais, documentos e prazos podem mudar. Confirme sempre no site oficial da prefeitura ou do DETRAN antes de fazer o pedido.
          </p>
        </details>
      </section>

      <!-- Chamada para o Multei -->
      <section class="action-cta-card" aria-labelledby="sec-cta">
        <h2 id="sec-cta" class="action-cta-title">Viu uma vaga reservada ocupada sem credencial?</h2>
        <p class="action-cta-desc">
          Registre no Multei. As placas e os rostos são desfocados automaticamente e o registro é anônimo.
        </p>
        <NuxtLink :to="multeiRoute('/multei')" class="btn-cta-primary">
          <MulteiIcon name="map" :size="18" />
          <span>Ir para o mapa do Multei</span>
        </NuxtLink>
      </section>
    </div>
  </MulteiInfoShell>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { isMulteiAppRoute, resolveMulteiRoutePath } from '~/utils/multeiStandalone';

// Página pública: no menu "Dúvidas?" do Multei e no sitemap.
useHead({
  title: 'Credencial de estacionamento para pessoa com deficiência - Multei | Vale PcD',
  meta: [
    {
      name: 'description',
      content: 'Como conseguir a credencial de estacionamento para pessoa com deficiência em cada estado do Brasil: quem tem direito, documentos e onde pedir.'
    }
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' }
  ]
});

useMulteiSeo({
  shareTitle: 'Como tirar a credencial de estacionamento PcD no seu estado',
  shareDescription: 'Quem tem direito, documentos e onde pedir a credencial de vaga para pessoa com deficiência em cada estado do Brasil.'
});

const dataAtualizacao = 'novembro de 2026';

/*
 * Dados por estado (órgão da capital + canais). Fonte: pesquisa em fontes públicas (nov/2026).
 * `link`: portais oficiais conferidos em 30/11/2026 (todos carregaram; 1746.rio bloqueia robôs,
 * mas abre normalmente no navegador). Os demais estados recebem o site oficial em SITES_OFICIAIS.
 */
const estados = [
  {
    uf: 'AC', nome: 'Acre', capital: 'Rio Branco', detran: 'DETRAN-AC',
    orgao: 'RBTrans (Superintendência Municipal de Transportes e Trânsito)',
    como: ['Atendimento presencial, em geral nos postos da OCA (Central de Atendimento ao Cidadão), com requerimento próprio.'],
    obs: 'O laudo deve ter CID, carimbo, CRM e assinatura do médico. Há cobrança de taxa.'
  },
  {
    uf: 'AL', nome: 'Alagoas', capital: 'Maceió', detran: 'DETRAN-AL',
    orgao: 'DMTT (Departamento Municipal de Transportes e Trânsito)',
    como: ['Atendimento presencial com agendamento, na sede do DMTT ou nas Centrais Já!.'],
    obs: 'Gratuito. A pessoa com deficiência deve comparecer, exceto em casos de TEA.'
  },
  {
    uf: 'AP', nome: 'Amapá', capital: 'Macapá', detran: 'DETRAN-AP',
    orgao: 'CTMac (Companhia de Trânsito e Transporte de Macapá)',
    como: ['Atendimento presencial na sede da CTMac ou nas unidades do Super Fácil.'],
    obs: 'Gratuito.'
  },
  {
    uf: 'AM', nome: 'Amazonas', capital: 'Manaus', detran: 'DETRAN-AM',
    orgao: 'IMMU (Instituto Municipal de Mobilidade Urbana)',
    como: ['Atendimento presencial, com agendamento prévio pelo site da Prefeitura.'],
    obs: 'O laudo deve ser original e recente, com CID, carimbo, CRM e assinatura do médico.'
  },
  {
    uf: 'BA', nome: 'Bahia', capital: 'Salvador', detran: 'DETRAN-BA',
    orgao: 'Transalvador (Superintendência de Trânsito de Salvador)',
    como: ['Pedido on-line pelo site da Transalvador, com login gov.br e envio dos documentos.'],
    obs: 'Gratuito. O laudo deve ter CID, assinatura, carimbo e CRM do médico.',
    link: 'https://transalvador.salvador.ba.gov.br/', linkLabel: 'Abrir site da Transalvador'
  },
  {
    uf: 'CE', nome: 'Ceará', capital: 'Fortaleza', detran: 'DETRAN-CE',
    orgao: 'AMC (Autarquia Municipal de Trânsito e Cidadania)',
    como: ['Pelos canais on-line da AMC ou presencialmente nas centrais da AMC e nos postos Vapt Vupt.'],
    obs: 'Fortaleza também atende pessoas com TEA e síndrome de Down.',
    link: 'https://amctransito.com.br/', linkLabel: 'Abrir site da AMC'
  },
  {
    uf: 'DF', nome: 'Distrito Federal', capital: 'Brasília', detran: 'DETRAN-DF',
    orgao: 'DETRAN-DF',
    como: ['Pedido junto à Gerência de Saúde do DETRAN-DF, que orienta sobre o formulário e agenda a perícia.'],
    link: 'https://www.detran.df.gov.br/', linkLabel: 'Abrir site do DETRAN-DF'
  },
  {
    uf: 'ES', nome: 'Espírito Santo', capital: 'Vitória', detran: 'DETRAN|ES',
    orgao: 'SETRAN (Secretaria Municipal de Transportes, Trânsito e Infraestrutura Urbana)',
    como: ['Pelo Protocolo Virtual da Prefeitura de Vitória ou presencialmente na central de atendimento da Prefeitura.'],
    obs: 'O laudo médico deve ter CID e ter sido emitido há menos de 6 meses.',
    demaisExtra: 'O pedido ao DETRAN|ES pode ser feito pelo site (com login Acesso Cidadão) ou nas Ciretrans.'
  },
  {
    uf: 'GO', nome: 'Goiás', capital: 'Goiânia', detran: 'DETRAN-GO',
    orgao: 'SMM (Secretaria Municipal de Mobilidade de Goiânia)',
    como: ['Pelo sistema on-line da Prefeitura de Goiânia ou presencialmente nas unidades do Atende Fácil.'],
    demaisExtra: 'O DETRAN-GO atende nas unidades Vapt Vupt ou Ciretran.'
  },
  {
    uf: 'MA', nome: 'Maranhão', capital: 'São Luís', detran: 'DETRAN-MA',
    orgao: 'SMTT (Secretaria Municipal de Trânsito e Transportes)',
    como: ['Pedido on-line pelo sistema da SMTT, com envio dos documentos digitalizados.']
  },
  {
    uf: 'MT', nome: 'Mato Grosso', capital: 'Cuiabá', detran: 'DETRAN-MT',
    orgao: 'SEMOB (Secretaria Municipal de Mobilidade Urbana de Cuiabá)',
    como: ['Atendimento presencial na sede da SEMOB, com requerimento próprio.'],
    obs: 'Cuiabá também atende pessoas com TEA.'
  },
  {
    uf: 'MS', nome: 'Mato Grosso do Sul', capital: 'Campo Grande', detran: 'DETRAN-MS',
    orgao: 'AGETRAN (Agência Municipal de Transporte e Trânsito)',
    como: ['Atendimento presencial na AGETRAN.'],
    demaisExtra: 'O DETRAN-MS atende na agência local.'
  },
  {
    uf: 'MG', nome: 'Minas Gerais', capital: 'Belo Horizonte', detran: 'DETRAN-MG',
    orgao: 'SUMOB (Superintendência de Mobilidade da Prefeitura, antiga BHTrans)',
    como: ['Pedido on-line no portal de serviços da Prefeitura de Belo Horizonte, com login gov.br.'],
    link: 'https://servicos.pbh.gov.br/', linkLabel: 'Abrir portal de serviços da PBH'
  },
  {
    uf: 'PA', nome: 'Pará', capital: 'Belém', detran: 'DETRAN-PA',
    orgao: 'Órgão municipal de mobilidade urbana da Prefeitura de Belém',
    como: ['Atendimento presencial na sede do órgão e em postos de atendimento ao cidadão (como Estação Cidadania e BelFácil).']
  },
  {
    uf: 'PB', nome: 'Paraíba', capital: 'João Pessoa', detran: 'DETRAN-PB',
    orgao: 'Semob-JP (Superintendência Executiva de Mobilidade Urbana)',
    como: ['Pelo portal da Semob-JP ou pelo aplicativo da Prefeitura, ou presencialmente na sede e nas Casas da Cidadania.']
  },
  {
    uf: 'PR', nome: 'Paraná', capital: 'Curitiba', detran: 'DETRAN-PR',
    orgao: 'Setran (Superintendência de Trânsito de Curitiba)',
    como: ['Atendimento presencial na Setran, com agendamento pelo portal de atendimento da Prefeitura.'],
    demaisExtra: 'O DETRAN-PR atende em suas unidades, com agendamento.'
  },
  {
    uf: 'PE', nome: 'Pernambuco', capital: 'Recife', detran: 'DETRAN-PE',
    orgao: 'CTTU (Autarquia de Trânsito e Transporte Urbano do Recife)',
    como: [
      'Pré-cadastro e agendamento pelo Conecta Recife (site ou aplicativo).',
      'Depois, atendimento presencial na CTTU, com os documentos originais.'
    ],
    obs: 'Se o pedido for feito por representante, a procuração deve ser registrada em cartório.',
    link: 'https://conecta.recife.pe.gov.br/', linkLabel: 'Abrir Conecta Recife'
  },
  {
    uf: 'PI', nome: 'Piauí', capital: 'Teresina', detran: 'DETRAN-PI',
    orgao: 'STRANS (Superintendência Municipal de Transportes e Trânsito)',
    como: ['Atendimento presencial na sede da STRANS.']
  },
  {
    uf: 'RJ', nome: 'Rio de Janeiro', capital: 'Rio de Janeiro', detran: 'DETRAN-RJ',
    orgao: 'SMTR (Secretaria Municipal de Transportes)',
    como: [
      'Pedido on-line pelos canais digitais da Prefeitura (Carioca Digital) ou presencialmente, com requerimento próprio.',
      'Informações pela Central 1746 ou (21) 3460-1746, de fora do município.'
    ],
    obs: 'O atestado médico deve ser feito no formulário padrão da SMTR. Pessoas com TEA também têm direito. Validade de até 5 anos.',
    link: 'https://www.1746.rio/', linkLabel: 'Abrir Central 1746'
  },
  {
    uf: 'RN', nome: 'Rio Grande do Norte', capital: 'Natal', detran: 'DETRAN-RN',
    orgao: 'STTU (Secretaria Municipal de Mobilidade Urbana)',
    como: ['Atendimento presencial com agendamento pelo site da STTU, na Central do Usuário ou em postos de atendimento.'],
    obs: 'A presença da pessoa com deficiência não é obrigatória no pedido.'
  },
  {
    uf: 'RS', nome: 'Rio Grande do Sul', capital: 'Porto Alegre', detran: 'DETRAN-RS',
    orgao: 'EPTC (Empresa Pública de Transporte e Circulação)',
    como: [
      'Pedido on-line pela Carta de Serviços da Prefeitura, com envio dos documentos digitalizados.',
      'Após a aprovação, a EPTC envia por e-mail o link para imprimir a credencial em papel A4, que deve ser plastificada.'
    ],
    obs: 'Somente para moradores de Porto Alegre. Isenta a Área Azul apenas nas vagas reservadas.',
    link: 'https://prefeitura.poa.br/', linkLabel: 'Abrir site da Prefeitura de Porto Alegre'
  },
  {
    uf: 'RO', nome: 'Rondônia', capital: 'Porto Velho', detran: 'DETRAN-RO',
    orgao: 'SEMTRAN (Secretaria Municipal de Trânsito, Mobilidade e Transportes)',
    como: ['Pelos canais digitais da Prefeitura de Porto Velho ou presencialmente na SEMTRAN.']
  },
  {
    uf: 'RR', nome: 'Roraima', capital: 'Boa Vista', detran: 'DETRAN-RR',
    orgao: 'Órgão municipal de trânsito da Prefeitura de Boa Vista',
    como: ['Atendimento presencial no órgão municipal de trânsito.'],
    obs: 'Gratuito. O laudo deve ter CID, carimbo, CRM e assinatura do médico.'
  },
  {
    uf: 'SC', nome: 'Santa Catarina', capital: 'Florianópolis', detran: 'DETRAN/SC',
    orgao: 'Diretoria de Trânsito da Prefeitura de Florianópolis',
    como: ['Pelo portal de serviços da Prefeitura ou presencialmente nas unidades do Pró-Cidadão.'],
    obs: 'O laudo médico deve ter CID. O comprovante de residência deve ser dos últimos 3 meses.'
  },
  {
    uf: 'SP', nome: 'São Paulo', capital: 'São Paulo', detran: 'DETRAN-SP',
    orgao: 'Prefeitura de São Paulo (Secretaria Municipal de Mobilidade e Trânsito): "Cartão DeFis"',
    como: [
      'Pedido on-line pelo Portal SP156, serviço "Cartão de estacionamento DeFis (pessoa com deficiência) – Solicitação".',
      'Análise em até 15 dias. Após a aprovação, o cartão é impresso pelo próprio portal, em folha A4.',
      'Para ajuda presencial com o pedido, agende atendimento numa unidade do Descomplica SP.'
    ],
    obs: 'Gratuito. O atestado médico deve ser recente e ter o CID e a descrição da condição.',
    demaisExtra: 'O pedido ao DETRAN-SP é feito pelos canais do Detran-SP e do Poupatempo.',
    link: 'https://sp156.prefeitura.sp.gov.br/', linkLabel: 'Abrir Portal SP156'
  },
  {
    uf: 'SE', nome: 'Sergipe', capital: 'Aracaju', detran: 'DETRAN-SE',
    orgao: 'SMTT (Superintendência Municipal de Transportes e Trânsito)',
    como: ['Atendimento presencial no setor de perícia médica da SMTT.'],
    obs: 'Há avaliação pericial obrigatória. O laudo deve ter CID, carimbo, CRM e assinatura do médico.'
  },
  {
    uf: 'TO', nome: 'Tocantins', capital: 'Palmas', detran: 'DETRAN-TO',
    orgao: 'Órgão municipal de trânsito da Prefeitura de Palmas',
    como: ['Consulte o serviço na área "Trânsito e Transporte" do site da Prefeitura ou nas unidades do Resolve Palmas.']
  }
];

const estadosPorNome = [...estados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const UFS = new Set(estados.map((e) => e.uf));

/*
 * Sites oficiais conferidos em 30/11/2026 (carregaram normalmente). São páginas iniciais da
 * prefeitura ou do órgão, não a página do serviço: o cartão mostra a dica de busca.
 */
const SITES_OFICIAIS = {
  AC: ['https://www.riobranco.ac.gov.br/', 'Abrir site da Prefeitura de Rio Branco'],
  AL: ['https://www.maceio.al.gov.br/', 'Abrir site da Prefeitura de Maceió'],
  AP: ['https://macapa.ap.gov.br/', 'Abrir site da Prefeitura de Macapá'],
  AM: ['https://immu.manaus.am.gov.br/', 'Abrir site do IMMU'],
  ES: ['https://www.vitoria.es.gov.br/', 'Abrir site da Prefeitura de Vitória'],
  GO: ['https://www.goiania.go.gov.br/', 'Abrir site da Prefeitura de Goiânia'],
  MA: ['https://sgt.smtt.saoluis.ma.gov.br/', 'Abrir sistema de pedidos da SMTT'],
  MT: ['https://www.cuiaba.mt.gov.br/', 'Abrir site da Prefeitura de Cuiabá'],
  MS: ['https://www.campogrande.ms.gov.br/', 'Abrir site da Prefeitura de Campo Grande'],
  PA: ['https://belem.pa.gov.br/', 'Abrir site da Prefeitura de Belém'],
  PB: ['https://www.joaopessoa.pb.gov.br/', 'Abrir site da Prefeitura de João Pessoa'],
  PR: ['https://www.curitiba.pr.gov.br/', 'Abrir site da Prefeitura de Curitiba'],
  PI: ['https://pmt.pi.gov.br/', 'Abrir site da Prefeitura de Teresina'],
  RN: ['https://www.natal.rn.gov.br/', 'Abrir site da Prefeitura de Natal'],
  RO: ['https://www.portovelho.ro.gov.br/', 'Abrir site da Prefeitura de Porto Velho'],
  RR: ['https://boavista.rr.gov.br/', 'Abrir site da Prefeitura de Boa Vista'],
  SC: ['https://www.pmf.sc.gov.br/', 'Abrir site da Prefeitura de Florianópolis'],
  SE: ['https://www.aracaju.se.gov.br/', 'Abrir site da Prefeitura de Aracaju'],
  TO: ['https://www.palmas.to.gov.br/', 'Abrir site da Prefeitura de Palmas']
};

// Portais de serviço já apontam para o atendimento; páginas iniciais recebem a dica de busca
const PORTAIS_DE_SERVICO = new Set(['SP', 'BA', 'PE', 'MA']);

for (const estado of estados) {
  const site = SITES_OFICIAIS[estado.uf];
  if (!estado.link && site) {
    estado.link = site[0];
    estado.linkLabel = site[1];
  }
  estado.linkDica = Boolean(estado.link) && !PORTAIS_DE_SERVICO.has(estado.uf);
}

const route = useRoute();
const router = useRouter();
const localePath = useLocalePath();

const multeiRoute = (target) => {
  if (isMulteiAppRoute(route.path)) {
    return resolveMulteiRoutePath(target, route.path);
  }
  return localePath(target);
};

const normalizarUf = (v) => {
  const uf = String(Array.isArray(v) ? v[0] : v || '').trim().toUpperCase();
  return UFS.has(uf) ? uf : '';
};

// Estado vem da URL (?uf=SP): funciona no SSR, no botão "voltar" e em links compartilhados
const ufSelecionada = ref(normalizarUf(route.query.uf));
const estadoAtual = computed(() => estados.find((e) => e.uf === ufSelecionada.value) || null);
const cityScope = ref('capital');
const legalDetailsOpen = ref(false);

const anuncio = ref('');
const copyFeedback = ref('');
let copyTimer = null;

watch(
  () => route.query.uf,
  (v) => {
    ufSelecionada.value = normalizarUf(v);
    cityScope.value = 'capital';
  }
);

onMounted(() => {
  if (typeof window !== 'undefined' && window.location.hash === '#sec-base-legal') {
    legalDetailsOpen.value = true;
  }
});

const openBaseLegal = () => {
  legalDetailsOpen.value = true;
};

const onToggleLegalDetails = (event) => {
  legalDetailsOpen.value = Boolean(event?.target?.open);
};

const onChangeEstado = async (event) => {
  const uf = normalizarUf(event.target.value);
  ufSelecionada.value = uf;
  cityScope.value = 'capital';
  copyFeedback.value = '';
  await router.replace({ query: { ...route.query, uf: uf || undefined } });
  if (uf) {
    anuncio.value = `Mostrando informações de ${estadoAtual.value?.nome}.`;
  }
};

const trocarEstado = async () => {
  await nextTick();
  const select = document.getElementById('uf-select');
  select?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  select?.focus();
};

const copiarLink = async () => {
  if (typeof window === 'undefined') return;
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    copyFeedback.value = 'Link copiado.';
  } catch {
    copyFeedback.value = `Copie este link: ${url}`;
  }
  if (copyTimer) clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copyFeedback.value = '';
  }, 5000);
};
</script>

<style scoped>
.credencial-body {
  display: flex;
  flex-direction: column;
}

/* Cabeçalho */
.hero-header {
  margin-bottom: 1.75rem;
}

.page-title {
  font-size: clamp(1.75rem, 4vw, 2.45rem);
  font-weight: 700;
  color: var(--text, #171c26);
  line-height: 1.18;
  margin: 0 0 0.65rem;
  text-wrap: balance;
}

.brand-accent {
  color: var(--primary-ink, #86007d);
}

.page-subtitle {
  font-size: 1.06rem;
  color: var(--text-muted, #475466);
  margin: 0 0 0.35rem;
  max-width: 68ch;
}

.page-updated {
  font-size: 0.86rem;
  color: var(--text-muted, #475466);
  margin: 0;
}

/* Ancoragem segura sob header fixo (81px desktop) */
#sec-estado,
#sec-direito,
#sec-como-pedir,
#sec-regras,
#sec-base-legal {
  scroll-margin-top: 104px;
}

/* Seletor + resultado */
.selector-card {
  background: var(--surface, #ffffff);
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.18));
  border-radius: 18px;
  padding: 1.5rem;
  margin-bottom: 1.75rem;
}

.selector-title {
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0 0 0.35rem;
}

.selector-label {
  display: block;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin-bottom: 0.45rem;
}

.selector-input {
  width: 100%;
  max-width: 420px;
  min-height: 48px;
  padding: 0.6rem 0.9rem;
  border-radius: 12px;
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.28));
  background: var(--surface, #ffffff);
  color: var(--text, #171c26);
  font-size: 1rem;
  font-family: inherit;
  font-weight: 600;
}

.selector-hint {
  margin: 0.45rem 0 0;
  font-size: 0.86rem;
  color: var(--text-muted, #475466);
  max-width: 68ch;
}

.state-empty {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 1.25rem 0 0;
  padding: 0.95rem 1.05rem;
  border-radius: 12px;
  background: var(--surface-elevated, #f1f5f9);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.1));
  color: var(--text, #171c26);
  font-size: 0.95rem;
  max-width: 68ch;
}

.state-empty-icon {
  color: var(--primary-ink, #86007d);
  flex-shrink: 0;
}

.state-card {
  margin-top: 1.35rem;
  padding-top: 1.35rem;
  border-top: 1px solid var(--border, rgba(0, 0, 0, 0.12));
}

.state-card-header {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-bottom: 1rem;
}

.state-uf {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--primary, #86007d);
  color: #ffffff;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.state-name {
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0;
}

/* Alternador Capital / Outra cidade */
.city-scope-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1.15rem;
}

.city-scope-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0.5rem 1rem;
  border-radius: 9999px;
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.2));
  background: var(--surface, #ffffff);
  color: var(--text, #171c26);
  font-family: inherit;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.city-scope-btn:hover {
  border-color: var(--primary-ink, #86007d);
  color: var(--primary-ink, #86007d);
}

.city-scope-btn.is-active {
  background: var(--primary, #86007d);
  border-color: var(--primary, #86007d);
  color: #ffffff;
}

.state-details {
  margin: 0 0 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.state-detail-row dt {
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--primary-ink, #86007d);
  margin-bottom: 0.25rem;
}

.state-detail-row dd {
  margin: 0;
  font-size: 0.98rem;
  color: var(--text, #171c26);
  line-height: 1.6;
  max-width: 68ch;
}

.state-how-list {
  margin: 0;
  padding-left: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.btn-official {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 46px;
  padding: 0.65rem 1.3rem;
  border-radius: 9999px;
  background: var(--primary, #86007d);
  color: #ffffff;
  font-weight: 700;
  text-decoration: none;
  margin-bottom: 1rem;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.btn-official:hover {
  background: var(--primary-hover, #a8009d);
  transform: translateY(-1px);
}

.link-hint {
  margin: -0.45rem 0 1.1rem;
  font-size: 0.88rem;
  color: var(--text-muted, #475466);
  max-width: 68ch;
}

/* Bloco Outra cidade (corrigido para modo claro + escuro AAA) */
.other-city {
  background: var(--surface-elevated, #f1f5f9);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.12));
  border-radius: 14px;
  padding: 1.05rem 1.15rem;
  margin-bottom: 1.15rem;
}

.other-city-title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0 0 0.4rem;
}

.other-city p {
  margin: 0 0 0.45rem;
  font-size: 0.95rem;
  color: var(--text-muted, #475466);
  line-height: 1.6;
  max-width: 68ch;
}

.other-city p:last-child {
  margin-bottom: 0;
}

.other-city strong {
  color: var(--text, #171c26);
}

.state-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.btn-secondary {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.55rem 1.1rem;
  border-radius: 9999px;
  border: 1.5px solid var(--primary-ink, #86007d);
  background: var(--surface, #ffffff);
  color: var(--primary-ink, #86007d);
  font-weight: 700;
  font-size: 0.92rem;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-secondary:hover {
  background: rgba(134, 0, 125, 0.08);
}

.copy-feedback {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--success-ink, #166534);
  overflow-wrap: anywhere;
}

/* Índice interno (alvos >= 44px) */
.page-index {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 2rem;
  font-size: 0.92rem;
}

.page-index-label {
  font-weight: 700;
  color: var(--text, #171c26);
}

.page-index ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.page-index a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0.45rem 0.95rem;
  border-radius: 9999px;
  background: rgba(134, 0, 125, 0.08);
  color: var(--primary-ink, #86007d);
  font-weight: 700;
  text-decoration: none;
  transition: background-color 0.15s ease;
}

.page-index a:hover {
  background: rgba(134, 0, 125, 0.16);
}

/* Conteúdo */
.info-card {
  background: var(--surface, #ffffff);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.1));
  border-radius: 18px;
  padding: 1.5rem 1.75rem;
  margin-bottom: 2rem;
}

.card-title,
.section-title {
  font-size: 1.38rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0 0 0.75rem;
  text-wrap: balance;
}

.card-text {
  font-size: 1rem;
  color: var(--text-muted, #475466);
  line-height: 1.65;
  max-width: 68ch;
  margin: 0 0 0.75rem;
}

.card-list {
  margin: 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  color: var(--text-muted, #475466);
  font-size: 0.96rem;
  line-height: 1.6;
}

.card-list li {
  max-width: 68ch;
}

.card-note {
  margin: 0.85rem 0 0;
  font-size: 0.9rem;
  color: var(--text-muted, #475466);
  max-width: 68ch;
}

.guide-section {
  margin-bottom: 2rem;
}

.steps-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.step-card {
  display: flex;
  gap: 0.95rem;
  background: var(--surface, #ffffff);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.1));
  border-radius: 16px;
  padding: 1.2rem 1.3rem;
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
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.step-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0.15rem 0 0.35rem;
}

.step-text {
  font-size: 0.95rem;
  color: var(--text-muted, #475466);
  line-height: 1.6;
  max-width: 68ch;
  margin: 0;
}

.step-text a {
  color: var(--primary-ink, #86007d);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.docs-details,
.legal-details {
  margin-top: 0.75rem;
}

.docs-details summary,
.legal-details summary {
  cursor: pointer;
  font-weight: 700;
  color: var(--primary-ink, #86007d);
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  list-style: none;
  text-decoration: underline;
  text-underline-offset: 3px;
  text-decoration-thickness: 1.5px;
}

.docs-details summary::-webkit-details-marker,
.legal-details summary::-webkit-details-marker {
  display: none;
}

.docs-details summary::before,
.legal-details summary::before {
  content: '';
  flex: 0 0 auto;
  width: 0.5em;
  height: 0.5em;
  border-right: 2.5px solid currentColor;
  border-bottom: 2.5px solid currentColor;
  transform: rotate(-45deg);
  transition: transform 0.2s ease;
  margin-right: 0.15rem;
}

.docs-details[open] summary::before,
.legal-details[open] summary::before {
  transform: rotate(45deg);
}

.docs-details[open] summary,
.legal-details[open] summary {
  margin-bottom: 0.6rem;
}

/* Regras de uso (adaptado claro + escuro) */
.warning-banner {
  background: var(--warning-bg, #fffbeb);
  border: 1.5px solid var(--warning-border, #d97706);
  border-radius: 18px;
  padding: 1.5rem 1.75rem;
  margin-bottom: 2rem;
}

.warning-header {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 0.9rem;
}

.warning-icon {
  color: var(--warning-title, #92400e);
  flex-shrink: 0;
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
  gap: 0.65rem;
}

.warning-list li {
  font-size: 0.96rem;
  line-height: 1.6;
  max-width: 68ch;
}

/* Base legal */
.legal-section {
  border: 1px solid var(--border, rgba(0, 0, 0, 0.12));
  border-radius: 16px;
  padding: 0.65rem 1.25rem 0.95rem;
  margin-bottom: 2rem;
  background: var(--surface, #ffffff);
}

/* Chamada para o Multei */
.action-cta-card {
  background: var(--surface, #ffffff);
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.16));
  border-radius: 20px;
  padding: 2rem 1.75rem;
}

.action-cta-title {
  font-size: clamp(1.3rem, 2.8vw, 1.65rem);
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0 0 0.6rem;
}

.action-cta-desc {
  font-size: 1rem;
  color: var(--text-muted, #475466);
  max-width: 64ch;
  margin: 0 0 1.35rem;
  line-height: 1.6;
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

/* Modo escuro — Manual da Marca AAA */
:global([data-theme="dark"] .selector-input) {
  color-scheme: dark;
  background: #0f121a;
  color: #f8fafc;
}

:global([data-theme="dark"] .state-uf) {
  background: #f687d4;
  color: #0f121a;
}

:global([data-theme="dark"] .city-scope-btn.is-active),
:global([data-theme="dark"] .btn-official),
:global([data-theme="dark"] .btn-cta-primary) {
  background: #f687d4;
  border-color: #f687d4;
  color: #0f121a;
}

:global([data-theme="dark"] .btn-official:hover),
:global([data-theme="dark"] .btn-cta-primary:hover) {
  background: #fbb8e6;
}

:global([data-theme="dark"] .btn-secondary:hover) {
  background: rgba(246, 135, 212, 0.14);
}

:global([data-theme="dark"] .page-index a) {
  background: rgba(246, 135, 212, 0.14);
}

:global([data-theme="dark"] .page-index a:hover) {
  background: rgba(246, 135, 212, 0.24);
}

:global([data-theme="dark"] .step-number) {
  background: rgba(246, 135, 212, 0.16);
}

@media (max-width: 960px) {
  #sec-estado,
  #sec-direito,
  #sec-como-pedir,
  #sec-regras,
  #sec-base-legal {
    scroll-margin-top: 84px;
  }
}

@media (max-width: 640px) {
  .selector-card,
  .info-card,
  .warning-banner,
  .action-cta-card {
    padding: 1.25rem 1.1rem;
  }

  .selector-input {
    max-width: none;
  }

  .btn-official,
  .btn-cta-primary {
    width: 100%;
    justify-content: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .docs-details summary::before,
  .legal-details summary::before,
  .city-scope-btn,
  .btn-official,
  .btn-cta-primary {
    transition: none;
  }
}
</style>
