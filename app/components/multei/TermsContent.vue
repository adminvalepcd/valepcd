<template>
  <div class="multei-terms-doc" :class="{ 'is-theme-aware': themeAware }">
    <header class="terms-doc-header">
      <component :is="headingTag" :id="titleId" class="terms-doc-main-title">
        Termos de Uso e Política de Privacidade do Multei
      </component>
      <p class="terms-doc-lead">
        Bem-vindo ao Multei! O Multei é um mapa interativo de mobilidade urbana e inteligência de dados cívicos, criado
        e mantido pela ONG Vale PcD. Nossa missão é mapear e registrar, de forma anônima e colaborativa, infrações de
        trânsito em vagas reservadas para pessoas com deficiência (PcD) e pessoas idosas e problemas de mobilidade
        urbana (calçadas esburacadas, falta de rampas etc.), gerando estatísticas para a melhoria da fiscalização e das
        cidades.
      </p>
      <div class="terms-doc-meta">
        <p>
          Ao acessar e enviar informações para
          <NuxtLink :to="mapHref" class="terms-doc-link" @click="$emit('navigate-map')">o mapa do Multei</NuxtLink>,
          você concorda com os termos abaixo.
        </p>
        <p>
          <strong>Última atualização:</strong> dezembro de 2026. Este documento complementa a
          <a href="/privacidade" target="_blank" rel="noopener noreferrer" class="terms-doc-link">
            <span>Política de Privacidade e Cookies do Vale PcD</span><NewWindowIcon />
          </a>. No que diz respeito ao Multei, prevalece o que está escrito aqui.
        </p>
      </div>
    </header>

    <!-- Resumo em linguagem simples + índice navegável das 12 cláusulas (apenas na página dedicada) -->
    <template v-if="showToc">
      <section class="terms-summary-box" aria-labelledby="terms-summary-heading">
        <h2 id="terms-summary-heading" class="terms-summary-title">Resumo em 30 segundos</h2>
        <ul class="terms-subitems">
          <li><strong>Sem multas oficiais:</strong> o Multei é um projeto social da ONG Vale PcD que gera dados públicos, não substitui o órgão de trânsito.</li>
          <li><strong>Registro anônimo:</strong> não pedimos conta, nome ou telefone; placas e rostos são censurados antes do salvamento e a foto original nunca é guardada.</li>
          <li><strong>Exclusão pelo mapa:</strong> por não haver vínculo com quem enviou, pedidos de revisão ou remoção são feitos no botão “Reportar ocorrência”.</li>
          <li><strong>Sua segurança vem primeiro:</strong> fotografe de um local seguro e envie somente fotos reais e inalteradas.</li>
        </ul>
      </section>

      <nav class="terms-toc" aria-label="Índice das cláusulas">
        <div class="terms-toc-group">
          <a href="#termos-de-uso" class="terms-toc-part">Parte 1: Termos de Uso</a>
          <ol class="terms-toc-list">
            <li><a href="#clausula-t1">1. Natureza do serviço e ausência de fins lucrativos</a></li>
            <li><a href="#clausula-t2">2. Responsabilidade de quem registra</a></li>
            <li><a href="#clausula-t3">3. Moderação comunitária e validação automática</a></li>
            <li><a href="#clausula-t4">4. Restrição de idade</a></li>
            <li><a href="#clausula-t5">5. Disponibilidade do sistema</a></li>
            <li><a href="#clausula-t6">6. Aviso de resolução por e-mail</a></li>
          </ol>
        </div>

        <div class="terms-toc-group">
          <a href="#politica-de-privacidade" class="terms-toc-part">Parte 2: Política de Privacidade</a>
          <ol class="terms-toc-list">
            <li><a href="#clausula-p1">1. Proteção total de rostos e placas</a></li>
            <li><a href="#clausula-p2">2. Dados de quem registra e rastreabilidade</a></li>
            <li><a href="#clausula-p3">3. Direito de exclusão (LGPD)</a></li>
            <li><a href="#clausula-p4">4. Infraestrutura e servidores fora do país</a></li>
            <li><a href="#clausula-p5">5. Cookies e publicidade</a></li>
            <li><a href="#aviso-resolucao-email">6. Aviso de resolução por e-mail (opcional)</a></li>
          </ol>
        </div>
      </nav>
    </template>

    <!-- Parte 1: Termos de Uso -->
    <section id="termos-de-uso" class="terms-part-section" aria-labelledby="heading-parte-1">
      <div class="terms-part-banner">
        <h2 v-if="headingTag === 'h1'" id="heading-parte-1" class="terms-part-title">Parte 1: Termos de Uso</h2>
        <h3 v-else id="heading-parte-1" class="terms-part-title">Parte 1: Termos de Uso</h3>
      </div>

      <div class="terms-clauses-list">
        <article id="clausula-t1" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">1. Natureza do Serviço e Ausência de Fins Lucrativos</h3>
          <h4 v-else class="terms-clause-title">1. Natureza do Serviço e Ausência de Fins Lucrativos</h4>
          <p>
            O Multei é um projeto social mantido pela ONG Vale PcD, sem fins lucrativos. Qualquer eventual recurso
            financeiro arrecadado será destinado exclusivamente à manutenção técnica da plataforma e ao apoio de outros
            projetos sociais da Vale PcD (como o programa de Psicoterapia para pessoas LGBTQIAPN+ e/ou com deficiência).
            O Multei não é um órgão autuador, não tem vínculo com departamentos de trânsito (Detran, BHTRANS, etc.) e
            não emite multas oficiais. Os dados gerados servem apenas para inteligência e estatística de fiscalização.
          </p>
        </article>

        <article id="clausula-t2" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">2. Responsabilidade da Pessoa Usuária (Quem registra a ocorrência)</h3>
          <h4 v-else class="terms-clause-title">2. Responsabilidade da Pessoa Usuária (Quem registra a ocorrência)</h4>
          <ul class="terms-subitems">
            <li>
              <strong>Segurança Física e Exercício da Cidadania:</strong> Embora o registro de imagens em vias públicas
              para documentar infrações seja um direito amparado pela lei (liberdade de informação e exercício da
              cidadania), o Multei e a ONG Vale PcD não têm como garantir a segurança física de quem usa a plataforma na
              rua. Nunca se coloque em risco para registrar uma ocorrência. O ato de fotografar no espaço público ocorre
              por conta e risco de quem registra a ocorrência. A plataforma não se responsabiliza por eventuais
              conflitos, agressões, danos materiais (como a quebra de um celular) ou danos morais decorrentes de atritos
              com motoristas ou terceiros no momento do registro. Recomendamos sempre manter a discrição e colocar a sua
              segurança e integridade em primeiro lugar.
            </li>
            <li>
              <strong>Uso Adequado:</strong> Você se compromete a enviar apenas fotografias reais e inalteradas da
              situação registrada (veículos estacionados irregularmente ou problemas de mobilidade urbana). É
              terminantemente proibido o envio de imagens falsas, discriminatórias, pornográficas ou que não tenham
              relação com o objetivo do projeto. Também é expressamente proibido o envio de imagens total ou
              parcialmente geradas por Inteligência Artificial, bem como fotos reais que tenham sido manipuladas ou
              retocadas (seja por Inteligência Artificial ou programas de edição de imagem, mesmo que a intenção seja
              apenas apagar ou alterar um pequeno detalhe da foto original). A integridade do nosso mapa depende da
              veracidade absoluta das ocorrências.
            </li>
          </ul>
        </article>

        <article id="clausula-t3" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">3. Moderação Comunitária e Inteligência Artificial</h3>
          <h4 v-else class="terms-clause-title">3. Moderação Comunitária e Inteligência Artificial</h4>
          <ul class="terms-subitems">
            <li>
              <strong>Filtro Automatizado:</strong> O Multei utiliza Inteligência Artificial para analisar
              automaticamente as imagens antes da publicação. Imagens identificadas como impróprias são bloqueadas
              instantaneamente.
            </li>
            <li>
              <strong>Licença de Uso:</strong> Ao enviar uma imagem para o Multei, você concede à ONG Vale PcD uma
              autorização irrestrita, gratuita e definitiva para exibir, processar e gerar relatórios estatísticos a
              partir desses dados.
            </li>
            <li>
              <strong>Reporte de Abusos:</strong> Qualquer pessoa pode reportar uma ocorrência publicada no mapa. Quando
              o motivo envolve a foto (por exemplo, rosto ou placa sem desfoque), a ocorrência permanece no mapa com a
              foto ocultada e o selo “Em revisão de denúncia” até a avaliação de uma pessoa moderadora da nossa equipe,
              que poderá restaurá-la ou removê-la. Reportes de endereço incorreto não ocultam a foto: a moderação
              confere e corrige o endereço.
            </li>
          </ul>
        </article>

        <article id="clausula-t4" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">4. Restrição de Idade</h3>
          <h4 v-else class="terms-clause-title">4. Restrição de Idade</h4>
          <p>
            O uso da plataforma para registro de ocorrências é recomendado para maiores de 18 (dezoito) anos. O Multei
            não coleta dados de registro (como data de nascimento), mas pressupõe que pessoas menores de idade estejam
            utilizando a ferramenta sob a supervisão de uma pessoa responsável legal.
          </p>
        </article>

        <article id="clausula-t5" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">5. Disponibilidade do Sistema (“No estado em que se encontra”)</h3>
          <h4 v-else class="terms-clause-title">5. Disponibilidade do Sistema (“No estado em que se encontra”)</h4>
          <p>
            O Multei é fornecido exatamente no estado em que se encontra. Por ser um projeto de impacto social mantido
            por doações e parcerias, não garantimos que os servidores estarão disponíveis sem interrupções, não
            garantimos o tempo em que o site ficará no ar ou o armazenamento vitalício do mapa. O sistema pode ser
            retirado do ar temporária ou definitivamente a qualquer momento, sem necessidade de aviso prévio e sem que
            isso gere qualquer direito a indenização.
          </p>
        </article>

        <article id="clausula-t6" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">6. Aviso de Resolução por E-mail</h3>
          <h4 v-else class="terms-clause-title">6. Aviso de Resolução por E-mail</h4>
          <p>
            O aviso “Me avise quando resolver” é apenas informativo. A resolução é declarada pelo órgão responsável ou
            pela moderação do Multei, e o Multei não garante o resultado da correção no local. Cadastre somente o seu
            próprio e-mail. O recurso pode ser alterado ou encerrado a qualquer momento.
          </p>
        </article>
      </div>

      <a v-if="showToc" href="#topo-termos" class="terms-back-top">
        <MulteiIcon name="arrow-up" :size="15" />
        <span>Voltar ao topo</span>
      </a>
    </section>

    <!-- Parte 2: Política de Privacidade -->
    <section id="politica-de-privacidade" class="terms-part-section" aria-labelledby="heading-parte-2">
      <div class="terms-part-banner">
        <h2 v-if="headingTag === 'h1'" id="heading-parte-2" class="terms-part-title">Parte 2: Política de Privacidade</h2>
        <h3 v-else id="heading-parte-2" class="terms-part-title">Parte 2: Política de Privacidade</h3>
      </div>

      <p class="terms-part-intro">
        A transparência é o nosso maior pilar. Desenvolvemos o Multei com foco em Privacidade desde a Concepção (um
        modelo onde a proteção de dados é a prioridade desde o desenho inicial do projeto) para proteger tanto quem
        registra uma ocorrência quanto quem é retratado nela.
      </p>

      <div class="terms-clauses-list">
        <article id="clausula-p1" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">1. Proteção Total dos Dados (Rostos e Placas)</h3>
          <h4 v-else class="terms-clause-title">1. Proteção Total dos Dados (Rostos e Placas)</h4>
          <p>
            O Multei não armazena dados que possam identificar pessoas nas fotos. A única exceção de dado pessoal é o
            e-mail opcional do aviso de resolução (item 6).
          </p>
          <ul class="terms-subitems">
            <li>
              <strong>Censura Imediata:</strong> Assim que você escolhe a foto, ela é analisada pela Inteligência
              Artificial do Google (Gemini), que confere se a imagem é adequada e localiza rostos humanos e placas de
              veículos. Em seguida, uma tarja (censura) é aplicada sobre eles diretamente na imagem.
            </li>
            <li>
              <strong>O que é salvo:</strong> A versão original é usada somente durante essa análise e nunca é
              armazenada pelo Multei. Apenas a imagem já censurada é gravada no nosso banco de dados e exibida no mapa.
              A análise usa o plano pago da API do Google, no qual o Google não usa as imagens enviadas para treinar
              seus modelos.
            </li>
          </ul>
        </article>

        <article id="clausula-p2" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">2. Dados de Quem Registra a Ocorrência e Rastreabilidade</h3>
          <h4 v-else class="terms-clause-title">2. Dados de Quem Registra a Ocorrência e Rastreabilidade</h4>
          <p>O envio de dados no Multei é 100% isolado e anônimo.</p>
          <ul class="terms-subitems">
            <li>
              Nós não exigimos criação de conta e não pedimos seu nome, e-mail ou telefone para registrar uma
              ocorrência. O e-mail só é pedido se você escolher o aviso opcional “Me avise quando resolver” (item 6).
            </li>
            <li>
              O sistema captura apenas dados de conexão temporários (necessários para o envio técnico da foto) e,
              somente quando você opta por ativar a localização (por exemplo, ao tocar em “Ativar GPS” ou “Registrar”) e
              após a sua autorização, as coordenadas de geolocalização (GPS) do momento do registro da ocorrência. A
              localização não é solicitada automaticamente ao abrir a página.
            </li>
            <li>
              <strong>Proteção contra retaliação:</strong> Como não guardamos nenhum vínculo entre o seu
              celular/computador e a ocorrência após o fechamento do site, é tecnicamente impossível que o Multei
              identifique quem foi a pessoa autora de uma ocorrência específica.
            </li>
          </ul>
        </article>

        <article id="clausula-p3" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">3. Direito de Exclusão (Esquecimento)</h3>
          <h4 v-else class="terms-clause-title">3. Direito de Exclusão (Esquecimento)</h4>
          <p>
            De acordo com o Artigo 12 da Lei Geral de Proteção de Dados, dados anonimizados não são considerados dados
            pessoais.
          </p>
          <ul class="terms-subitems">
            <li>
              <strong>Exclusão pelo Mapa:</strong> Como não existe uma conta de usuário ou lista de “Minhas
              Ocorrências”, a única forma de solicitar a exclusão de uma imagem já publicada é localizando a ocorrência
              específica no mapa público e utilizando o botão “Reportar ocorrência”. Em reportes que envolvem a foto,
              ela fica ocultada com o selo “Em revisão de denúncia” até que a moderação decida restaurá-la ou
              removê-la.
            </li>
            <li>
              <strong>Irreversibilidade:</strong> Devido à natureza estritamente anônima do envio, não podemos atender a
              pedidos de exclusão enviados por e-mail (ex.: “apaguem a foto que enviei ontem”), pois não temos como
              provar tecnicamente que a foto listada no banco de dados pertence à pessoa que está solicitando a remoção.
            </li>
          </ul>
        </article>

        <article id="clausula-p4" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">4. Infraestrutura e Servidores Fora do País</h3>
          <h4 v-else class="terms-clause-title">4. Infraestrutura e Servidores Fora do País</h4>
          <p>
            Para processar a censura inteligente e manter o mapa no ar, o Multei utiliza serviços de computação em nuvem
            de grande porte: Google (Gemini para a análise das fotos, Firebase para o banco de dados e o armazenamento das
            imagens censuradas, Google Workspace para o envio de e-mails, Google Analytics, Google AdSense e Google Ad
            Manager), Vercel (hospedagem do site) e Cloudflare (verificação anti-robô). Ao usar o Multei, você está
            ciente de que esses dados podem ser processados em servidores localizados fora do Brasil, conforme os termos
            e as políticas de privacidade de cada empresa, que adotam protocolos globais de segurança.
          </p>
        </article>

        <article id="clausula-p5" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">5. Uso de Cookies e Tecnologias de Rastreamento</h3>
          <h4 v-else class="terms-clause-title">5. Uso de Cookies e Tecnologias de Rastreamento</h4>
          <p>
            O Multei utiliza “cookies” (pequenos arquivos de texto salvos no seu navegador) e tecnologias semelhantes
            para garantir o funcionamento do site, medir o desempenho e exibir anúncios.
          </p>
          <ul class="terms-subitems">
            <li>
              <strong>Cookies Essenciais e de Desempenho:</strong> Utilizamos serviços como a Vercel para hospedar o
              site e entender métricas técnicas (como tempo de carregamento da página e prevenção de ataques). Esses
              cookies não rastreiam quem você é, apenas garantem que o site funcione de forma rápida e segura.
            </li>
            <li>
              <strong>Cookies de Publicidade (Google AdSense e anúncios premiados via Google Ad Manager):</strong> Para
              ajudar a custear a manutenção do projeto e o processamento de Inteligência Artificial (censura de rostos e
              placas), exibimos anúncios fornecidos pelo Google AdSense e, mediante sua confirmação explícita em tela,
              podemos exibir um anúncio premiado curto do Google Ad Manager após <strong>2 ocorrências salvas</strong>
              ou <strong>4 análises livres por IA</strong> (na 5ª análise, o que ocorrer primeiro, com reinício diário
              automático à 01h no horário local). O Google e seus parceiros podem utilizar cookies para exibir anúncios
              relevantes com base nas suas visitas anteriores ao nosso site ou a outros sites na internet.
            </li>
            <li>
              <strong>Sua escolha:</strong> Cookies de medição e de publicidade só são ativados se você escolher
              “Aceitar todos” no aviso de cookies. Com “Apenas essenciais”, anúncios ainda podem aparecer, mas sem
              personalização. A escolha vale por 30 dias para todo o site do Vale PcD e pode ser mudada a qualquer
              momento em “Preferências de cookies” (no rodapé do site ou no menu “Dúvidas?” do mapa). Você também pode
              gerenciar anúncios nas “Configurações de Anúncios” da sua conta Google ou bloquear cookies no navegador.
            </li>
          </ul>
        </article>

        <article id="aviso-resolucao-email" class="terms-clause-item">
          <h3 v-if="headingTag === 'h1'" class="terms-clause-title">6. Aviso de Resolução por E-mail (opcional)</h3>
          <h4 v-else class="terms-clause-title">6. Aviso de Resolução por E-mail (opcional)</h4>
          <p>
            Nas ocorrências de mobilidade urbana, você pode pedir para receber um único e-mail quando a ocorrência for
            marcada como resolvida (“Me avise quando resolver”).
          </p>
          <ul class="terms-subitems">
            <li>
              <strong>Dado coletado e finalidade:</strong> somente o seu e-mail, usado exclusivamente para enviar o
              código de confirmação e o aviso de resolução daquela ocorrência. Nunca para propaganda ou outros fins.
            </li>
            <li>
              <strong>Base legal:</strong> o seu consentimento (Lei nº 13.709/2018 – LGPD, art. 7º, I), dado ao marcar a
              caixa de aceite e confirmado com o código de 6 dígitos enviado ao seu e-mail.
            </li>
            <li>
              <strong>Prazo de guarda:</strong> o e-mail fica guardado de forma cifrada e separado dos dados públicos da
              ocorrência, e é excluído logo após o envio do aviso, quando você cancela ou, no máximo, em 12 meses.
              Pedidos não confirmados com o código são excluídos em 24 horas.
            </li>
            <li>
              <strong>Cancelamento:</strong> a qualquer momento, pelo link “Cancelar aviso” do e-mail com o código, ou
              pelo contato <a href="mailto:multei@valepcd.com.br" class="terms-doc-link">multei@valepcd.com.br</a>.
            </li>
            <li>
              <strong>Serviços utilizados:</strong> o envio é feito pelo Google (Google Workspace), a partir de
              <a href="mailto:multei@valepcd.com.br" class="terms-doc-link">multei@valepcd.com.br</a>, e a verificação
              anti-robô do formulário é feita pela Cloudflare (Turnstile). Esses serviços podem processar dados em
              servidores fora do Brasil. As cópias técnicas dos e-mails enviados são apagadas automaticamente em até 30
              dias.
            </li>
            <li>
              <strong>Sem conta:</strong> cada pedido vale somente para uma ocorrência. Cadastre apenas o seu próprio
              e-mail.
            </li>
          </ul>
        </article>
      </div>

      <a v-if="showToc" href="#topo-termos" class="terms-back-top">
        <MulteiIcon name="arrow-up" :size="15" />
        <span>Voltar ao topo</span>
      </a>
    </section>

    <footer class="terms-contact-box">
      <p class="terms-contact-text">
        <strong>Contato institucional e parcerias:</strong> Para dúvidas sobre impacto social, parcerias com o poder
        público ou sobre nossa atuação, escreva para
        <a href="mailto:multei@valepcd.com.br" class="terms-doc-link">multei@valepcd.com.br</a>.
      </p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { isMulteiAppRoute, resolveMulteiRoutePath } from '~/utils/multeiStandalone';

const route = useRoute();
const localePath = useLocalePath();

const mapHref = computed(() =>
  isMulteiAppRoute(route.path)
    ? resolveMulteiRoutePath('/multei', route.path)
    : localePath('/multei')
);

withDefaults(
  defineProps<{
    headingTag?: 'h1' | 'h2';
    titleId?: string;
    /** Exibe resumo em 30s, índice das 12 cláusulas e "Voltar ao topo" (usado na página dedicada; oculto no pop-up do mapa). */
    showToc?: boolean;
    /** Adapta cores ao modo escuro global (ativado na página dedicada; mantido claro dentro do pop-up do mapa). */
    themeAware?: boolean;
  }>(),
  {
    headingTag: 'h1',
    titleId: 'multei-terms-main-title',
    showToc: false,
    themeAware: false
  }
);

defineEmits<{
  (e: 'navigate-map'): void;
}>();
</script>

<style scoped>
.multei-terms-doc {
  --td-text-primary: #171c26;
  --td-text-secondary: #475466;
  --td-surface: #ffffff;
  --td-surface-alt: #f1f5f9;
  --td-border: rgba(15, 23, 42, 0.14);
  --td-accent: #86007d;

  display: flex;
  flex-direction: column;
  gap: 2.25rem;
  color: var(--td-text-primary);
}

/* Vite 8 / LightningCSS-safe dark tokens (somente na página dedicada; o pop-up do mapa permanece claro) */
:global([data-theme="dark"] .multei-terms-doc.is-theme-aware) {
  --td-text-primary: #f8fafc;
  --td-text-secondary: #e2e8f0;
  --td-surface: #171c26;
  --td-surface-alt: #1e2534;
  --td-border: rgba(255, 255, 255, 0.14);
  --td-accent: #f687d4;
}

.terms-doc-header {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.terms-doc-main-title {
  font-size: clamp(1.75rem, 4vw, 2.35rem);
  font-weight: 700;
  line-height: 1.18;
  letter-spacing: -0.015em;
  color: var(--td-text-primary);
  margin: 0;
  text-wrap: balance;
}

.terms-doc-lead,
.terms-part-intro {
  font-size: 1rem;
  line-height: 1.68;
  color: var(--td-text-secondary);
  max-width: 68ch;
  margin: 0;
}

.terms-doc-meta {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem 1.15rem;
  border-radius: 14px;
  background: var(--td-surface-alt);
  border: 1px solid var(--td-border);
  max-width: 68ch;
}

.terms-doc-meta p {
  margin: 0;
  font-size: 0.94rem;
  line-height: 1.6;
  color: var(--td-text-primary);
}

.terms-doc-link {
  color: var(--td-accent);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* Resumo 30s + Índice das 12 cláusulas */
.terms-summary-box {
  background: var(--td-surface);
  border: 1.5px solid var(--td-border);
  border-radius: 16px;
  padding: 1.35rem 1.45rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.terms-summary-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--td-text-primary);
}

.terms-toc {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem 2rem;
  padding: 1.25rem 0;
  border-top: 1px solid var(--td-border);
  border-bottom: 1px solid var(--td-border);
}

.terms-toc-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.terms-toc-part {
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--td-text-primary);
  text-decoration: none;
  min-height: 36px;
  display: inline-flex;
  align-items: center;
}

.terms-toc-part:hover {
  color: var(--td-accent);
  text-decoration: underline;
}

.terms-toc-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.terms-toc-list a {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--td-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.terms-part-section {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  scroll-margin-top: 104px;
}

.terms-part-banner {
  padding-bottom: 0.75rem;
  border-bottom: 2px solid var(--td-border);
}

.terms-part-title {
  font-size: clamp(1.35rem, 2.8vw, 1.65rem);
  font-weight: 700;
  color: var(--td-text-primary);
  margin: 0;
  line-height: 1.25;
}

/* Lista editorial plana (sem cards aninhados) */
.terms-clauses-list {
  display: flex;
  flex-direction: column;
}

.terms-clause-item {
  padding: 1.25rem 0;
  border-bottom: 1px solid var(--td-border);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  scroll-margin-top: 104px;
}

.terms-clause-item:last-child {
  border-bottom: none;
}

.terms-clause-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--td-text-primary);
  margin: 0;
  line-height: 1.35;
  text-wrap: balance;
}

.terms-clause-item p {
  margin: 0;
  font-size: 0.98rem;
  line-height: 1.68;
  color: var(--td-text-secondary);
  max-width: 68ch;
}

.terms-subitems {
  margin: 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.terms-subitems li {
  font-size: 0.98rem;
  line-height: 1.68;
  color: var(--td-text-secondary);
  max-width: 68ch;
}

.terms-subitems strong,
.terms-contact-text strong {
  color: var(--td-text-primary);
}

.terms-back-top {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  width: fit-content;
  min-height: 44px;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--td-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.terms-contact-box {
  background: var(--td-surface-alt);
  border: 1px solid var(--td-border);
  border-radius: 16px;
  padding: 1.25rem 1.4rem;
}

.terms-contact-text {
  margin: 0;
  font-size: 0.96rem;
  line-height: 1.65;
  color: var(--td-text-secondary);
  max-width: 68ch;
}

/* Dentro do pop-up do mapa (720px), preenche a largura do modal sem espaço vazio à direita */
.multei-terms-doc:not(.is-theme-aware) .terms-doc-lead,
.multei-terms-doc:not(.is-theme-aware) .terms-part-intro,
.multei-terms-doc:not(.is-theme-aware) .terms-doc-meta,
.multei-terms-doc:not(.is-theme-aware) .terms-clause-item p,
.multei-terms-doc:not(.is-theme-aware) .terms-subitems li,
.multei-terms-doc:not(.is-theme-aware) .terms-contact-text {
  max-width: none;
}

@media (max-width: 760px) {
  .terms-toc {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 960px) {
  .terms-part-section,
  .terms-clause-item {
    scroll-margin-top: 84px;
  }
}
</style>
