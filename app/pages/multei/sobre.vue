<template>
  <MulteiInfoShell active="sobre">
    <div class="sobre-body">
      <!-- Cabeçalho editorial -->
      <header class="hero-header">
        <h1 class="page-title">
          Sobre o <span class="brand-accent">Multei</span>
        </h1>
        <p class="page-subtitle">
          Mapa colaborativo e anônimo mantido pela ONG Vale PcD para registrar desrespeito às vagas reservadas para
          pessoas com deficiência e pessoas idosas e barreiras de mobilidade urbana nas cidades brasileiras.
        </p>
      </header>

      <!-- Painel de ocorrências em tempo real -->
      <section class="metrics-section" aria-labelledby="metrics-heading">
        <div class="metrics-header">
          <div class="metrics-heading-group">
            <h2 id="metrics-heading" class="section-title">Ocorrências mapeadas em tempo real</h2>
            <p class="metrics-legend">
              <strong>Ativas no mapa</strong> = Infrações de trânsito + Mobilidade urbana.
              <strong>Resolvidos</strong> = histórico de barreiras urbanas já reparadas e confirmadas.
            </p>
          </div>
          <span class="live-indicator" role="status">
            <span class="live-dot" aria-hidden="true"></span>
            <span>Atualização ao vivo</span>
          </span>
        </div>

        <!-- Região exclusiva para leitores de tela -->
        <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {{ liveSrAnnouncement }}
        </div>

        <!-- Estado de erro com recuperação -->
        <div v-if="statsError && !hasHydratedRemoteStats" class="stats-error-bar" role="alert">
          <MulteiIcon name="alert-triangle" :size="18" class="stats-error-icon" />
          <span>Não foi possível carregar os indicadores atualizados agora.</span>
          <button type="button" class="btn-retry-stats" @click="loadStatsOnce">
            <MulteiIcon name="refresh" :size="15" />
            <span>Tentar novamente</span>
          </button>
        </div>

        <div class="metrics-grid" :aria-busy="isLoadingStats ? 'true' : 'false'">
          <!-- 1. Total Ativas -->
          <article class="metric-card is-highlight" :class="{ 'is-live-pulsing': activePulses.totalGeral }">
            <div class="metric-card-head">
              <span class="metric-icon is-purple" aria-hidden="true">
                <MulteiIcon name="map-pin" :size="18" />
              </span>
              <h3 class="metric-label">Ocorrências ativas</h3>
            </div>
            <div class="metric-number-row">
              <div v-if="isLoadingStats" class="metric-skeleton" aria-label="Carregando indicador">—</div>
              <div v-else class="metric-number">
                <span aria-hidden="true">{{ formatCompact(animatedStats.totalGeral) }}</span>
                <span class="sr-only">{{ formatNumber(animatedStats.totalGeral) }}</span>
              </div>
              <transition name="plus-one-pop">
                <span
                  v-if="activeBadges.totalGeral"
                  :key="badgeRenderKeys.totalGeral"
                  class="live-plus-one-badge"
                  aria-hidden="true"
                >
                  +1
                </span>
              </transition>
            </div>
            <p class="metric-description">
              Total de registros validados e visíveis hoje no mapa público.
            </p>
          </article>

          <!-- 2. Infrações de Trânsito -->
          <article class="metric-card" :class="{ 'is-live-pulsing': activePulses.infracoesTransito }">
            <div class="metric-card-head">
              <span class="metric-icon is-red" aria-hidden="true">
                <MulteiIcon name="car" :size="18" />
              </span>
              <h3 class="metric-label">Infrações de trânsito</h3>
            </div>
            <div class="metric-number-row">
              <div v-if="isLoadingStats" class="metric-skeleton" aria-label="Carregando indicador">—</div>
              <div v-else class="metric-number">
                <span aria-hidden="true">{{ formatCompact(animatedStats.infracoesTransito) }}</span>
                <span class="sr-only">{{ formatNumber(animatedStats.infracoesTransito) }}</span>
              </div>
              <transition name="plus-one-pop">
                <span
                  v-if="activeBadges.infracoesTransito"
                  :key="badgeRenderKeys.infracoesTransito"
                  class="live-plus-one-badge"
                  aria-hidden="true"
                >
                  +1
                </span>
              </transition>
            </div>
            <p class="metric-description">
              Vagas PcD ou de idosos ocupadas sem credencial, rampas e calçadas bloqueadas.
            </p>
          </article>

          <!-- 3. Mobilidade Urbana -->
          <article class="metric-card" :class="{ 'is-live-pulsing': activePulses.mobilidadeUrbana }">
            <div class="metric-card-head">
              <span class="metric-icon is-orange" aria-hidden="true">
                <MulteiIcon name="accessibility" :size="18" />
              </span>
              <h3 class="metric-label">Mobilidade urbana</h3>
            </div>
            <div class="metric-number-row">
              <div v-if="isLoadingStats" class="metric-skeleton" aria-label="Carregando indicador">—</div>
              <div v-else class="metric-number">
                <span aria-hidden="true">{{ formatCompact(animatedStats.mobilidadeUrbana) }}</span>
                <span class="sr-only">{{ formatNumber(animatedStats.mobilidadeUrbana) }}</span>
              </div>
              <transition name="plus-one-pop">
                <span
                  v-if="activeBadges.mobilidadeUrbana"
                  :key="badgeRenderKeys.mobilidadeUrbana"
                  class="live-plus-one-badge"
                  aria-hidden="true"
                >
                  +1
                </span>
              </transition>
            </div>
            <p class="metric-description">
              Calçadas quebradas, falta de rampas, piso tátil danificado e obstáculos fixos.
            </p>
          </article>

          <!-- 4. Problemas Resolvidos -->
          <article class="metric-card" :class="{ 'is-live-pulsing': activePulses.resolvidos }">
            <div class="metric-card-head">
              <span class="metric-icon is-green" aria-hidden="true">
                <MulteiIcon name="check-circle" :size="18" />
              </span>
              <h3 class="metric-label">Problemas resolvidos</h3>
            </div>
            <div class="metric-number-row">
              <div v-if="isLoadingStats" class="metric-skeleton" aria-label="Carregando indicador">—</div>
              <div v-else class="metric-number">
                <span aria-hidden="true">{{ formatCompact(animatedStats.resolvidos) }}</span>
                <span class="sr-only">{{ formatNumber(animatedStats.resolvidos) }}</span>
              </div>
              <transition name="plus-one-pop">
                <span
                  v-if="activeBadges.resolvidos"
                  :key="badgeRenderKeys.resolvidos"
                  class="live-plus-one-badge is-green"
                  aria-hidden="true"
                >
                  +1
                </span>
              </transition>
            </div>
            <p class="metric-description">
              Barreiras urbanas reparadas e confirmadas por órgãos parceiros ou pela comunidade.
            </p>
          </article>
        </div>
      </section>

      <!-- Como funciona na prática -->
      <section class="pillars-section" aria-labelledby="pillars-heading">
        <h2 id="pillars-heading" class="section-title">Como o Multei transforma registros em dados públicos</h2>

        <div class="pillars-grid">
          <article class="pillar-card">
            <span class="pillar-icon is-purple" aria-hidden="true">
              <MulteiIcon name="sparkles" :size="20" />
            </span>
            <h3 class="pillar-title">Validação automática das fotos</h3>
            <p class="pillar-text">
              Cada imagem enviada passa por análise automatizada para confirmar se retrata uma infração de trânsito ou
              barreira arquitetônica real antes de ir ao mapa.
            </p>
          </article>

          <article class="pillar-card">
            <span class="pillar-icon is-blue" aria-hidden="true">
              <MulteiIcon name="eye-off" :size="20" />
            </span>
            <h3 class="pillar-title">Privacidade e anonimato</h3>
            <p class="pillar-text">
              Rostos de pedestres e placas de veículos são desfocados automaticamente antes do salvamento. Não pedimos
              conta nem dados pessoais de quem registra.
            </p>
          </article>

          <article class="pillar-card">
            <span class="pillar-icon is-green" aria-hidden="true">
              <MulteiIcon name="building" :size="20" />
            </span>
            <h3 class="pillar-title">Inteligência para políticas públicas</h3>
            <p class="pillar-text">
              O mapa evidencia pontos críticos de desrespeito e falta de infraestrutura, ajudando prefeituras e órgãos
              de trânsito a direcionar fiscalização e obras.
            </p>
          </article>
        </div>
      </section>

      <!-- Quem mantém & Parcerias com o Poder Público -->
      <section id="parcerias" class="partners-section" aria-labelledby="partners-heading">
        <div class="partners-header">
          <span class="pillar-icon is-purple" aria-hidden="true">
            <MulteiIcon name="building" :size="20" />
          </span>
          <h2 id="partners-heading" class="section-title">Quem mantém e canal direto para parcerias</h2>
        </div>

        <p class="partners-text">
          O Multei é uma iniciativa social sem fins lucrativos criada e mantida pela <strong>ONG Vale PcD</strong>.
          Não somos órgão autuador e não emitimos multas oficiais — nosso papel é gerar dados cívicos abertos e
          georreferenciados para apoiar a gestão pública, a imprensa e a sociedade civil.
        </p>
        <p class="partners-text">
          <strong>Representa uma prefeitura, secretaria de mobilidade, órgão de trânsito, universidade ou projeto de pesquisa?</strong>
          Oferecemos acesso ao painel de acompanhamento municipal para identificar pontos críticos da cidade e marcar
          barreiras de acessibilidade como resolvidas com transparência.
        </p>

        <div class="partners-actions">
          <a
            href="mailto:multei@valepcd.com.br?subject=Parceria%20Multei%20-%20Vale%20PcD"
            class="btn-cta-primary"
          >
            <MulteiIcon name="mail" :size="18" />
            <span>Falar sobre parcerias (multei@valepcd.com.br)</span>
          </a>

          <NuxtLink
            v-if="!isAppScope"
            :to="localePath('/institucional/sobre')"
            class="btn-cta-secondary"
          >
            <span>Conhecer a ONG Vale PcD</span>
            <MulteiIcon name="arrow-right" :size="16" />
          </NuxtLink>
        </div>
      </section>

      <!-- Resumo conciso de transparência e governança (sem duplicar os termos inteiros) -->
      <section id="termos-e-privacidade" class="governance-section" aria-labelledby="legal-heading">
        <h2 id="legal-heading" class="section-title">Transparência, LGPD e Termos de Uso</h2>
        <p class="governance-lead">
          O Multei foi desenhado com foco em privacidade desde a concepção e uso responsável em vias públicas:
        </p>

        <ul class="governance-list">
          <li>
            <strong>Não emite multas:</strong> os registros geram estatísticas públicas; para fiscalização imediata,
            acione o órgão de trânsito do município.
          </li>
          <li>
            <strong>Anonimato e desfoque imediato:</strong> a imagem original nunca é armazenada; salvamos apenas a
            versão com rostos e placas censurados, sem conta de usuário.
          </li>
          <li>
            <strong>Moderação e exclusão pelo mapa:</strong> qualquer pessoa pode reportar fotos com falha de desfoque
            ou erros diretamente na ocorrência (Art. 12 da LGPD).
          </li>
          <li>
            <strong>Apenas fotos reais e seguras:</strong> é proibido enviar imagens alteradas ou geradas por IA, e sua
            segurança física deve vir sempre em primeiro lugar.
          </li>
        </ul>

        <NuxtLink :to="multeiRoute('/multei/termos')" class="governance-link">
          <span>Ler Termos de Uso e Política de Privacidade na íntegra</span>
          <MulteiIcon name="arrow-right" :size="16" />
        </NuxtLink>
      </section>

      <!-- Chamada final -->
      <section class="action-cta-card" aria-labelledby="sobre-cta-title">
        <h2 id="sobre-cta-title" class="action-cta-title">Faça parte da mudança na sua cidade</h2>
        <p class="action-cta-desc">
          Viu uma vaga reservada ocupada sem credencial ou uma barreira de mobilidade urbana na calçada? Registre no
          mapa em poucos segundos.
        </p>
        <div class="action-cta-buttons">
          <NuxtLink :to="multeiRoute('/multei')" class="btn-cta-primary">
            <MulteiIcon name="map" :size="18" />
            <span>Abrir Mapa do Multei</span>
          </NuxtLink>
          <NuxtLink :to="multeiRoute('/multei/orientacoes')" class="btn-cta-secondary">
            <span>Ver guia de como usar e fotografar</span>
          </NuxtLink>
        </div>
      </section>
    </div>
  </MulteiInfoShell>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { isMulteiAppRoute, resolveMulteiRoutePath } from '~/utils/multeiStandalone';

const route = useRoute();
const localePath = useLocalePath();
const isAppScope = computed(() => isMulteiAppRoute(route.path));

const multeiRoute = (target: string) => {
  if (isAppScope.value) {
    return resolveMulteiRoutePath(target, route.path);
  }
  return localePath(target);
};

useHead({
  title: 'Sobre o Multei e Estatísticas em Tempo Real | Vale PcD',
  meta: [
    {
      name: 'description',
      content:
        'Conheça o Multei, acompanhe em tempo real ocorrências de vagas PcD, mobilidade urbana e problemas resolvidos, e saiba como prefeituras podem firmar parceria com a ONG Vale PcD.'
    }
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' }
  ]
});

useMulteiSeo({
  shareTitle: 'Multei em números: vagas PcD e acessibilidade em tempo real',
  shareDescription:
    'Veja quantas ocorrências já foram registradas e resolvidas no Multei, o mapa colaborativo da ONG Vale PcD por cidades mais acessíveis.'
});

type StatKey = 'totalGeral' | 'infracoesTransito' | 'mobilidadeUrbana' | 'resolvidos';

const isLoadingStats = ref(true);
const statsError = ref(false);
const hasHydratedRemoteStats = ref(false);
const liveSrAnnouncement = ref('');

const stats = ref<Record<StatKey, number>>({
  totalGeral: 0,
  infracoesTransito: 0,
  mobilidadeUrbana: 0,
  resolvidos: 0
});

const animatedStats = reactive<Record<StatKey, number>>({
  totalGeral: 0,
  infracoesTransito: 0,
  mobilidadeUrbana: 0,
  resolvidos: 0
});

const activeBadges = reactive<Record<StatKey, boolean>>({
  totalGeral: false,
  infracoesTransito: false,
  mobilidadeUrbana: false,
  resolvidos: false
});

const badgeRenderKeys = reactive<Record<StatKey, number>>({
  totalGeral: 0,
  infracoesTransito: 0,
  mobilidadeUrbana: 0,
  resolvidos: 0
});

const activePulses = reactive<Record<StatKey, boolean>>({
  totalGeral: false,
  infracoesTransito: false,
  mobilidadeUrbana: false,
  resolvidos: false
});

let unsubscribeLiveEvents: (() => void) | null = null;
let unsubscribeStatsDoc: (() => void) | null = null;
const animationFrameIds: Partial<Record<StatKey, number>> = {};
const badgeTimers: Partial<Record<StatKey, ReturnType<typeof setTimeout>>> = {};
const pulseTimers: Partial<Record<StatKey, ReturnType<typeof setTimeout>>> = {};
let srAnnounceTimer: ReturnType<typeof setTimeout> | null = null;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const triggerPlusOneVisual = (key: StatKey) => {
  badgeRenderKeys[key] += 1;
  activeBadges[key] = true;
  if (!prefersReducedMotion()) {
    activePulses[key] = true;
  }

  if (badgeTimers[key]) clearTimeout(badgeTimers[key]);
  badgeTimers[key] = setTimeout(() => {
    activeBadges[key] = false;
  }, 1800);

  if (pulseTimers[key]) clearTimeout(pulseTimers[key]);
  pulseTimers[key] = setTimeout(() => {
    activePulses[key] = false;
  }, 1400);
};

const announceForScreenReader = (category: string) => {
  let message = '';
  if (category === 'infracoesTransito') {
    message = '+1 ocorrência de infração de trânsito foi registrada';
  } else if (category === 'mobilidadeUrbana') {
    message = '+1 ocorrência de mobilidade urbana foi registrada';
  } else if (category === 'resolvidos') {
    message = '+1 ocorrência foi marcada como resolvida';
  }
  if (!message) return;

  if (srAnnounceTimer) clearTimeout(srAnnounceTimer);
  liveSrAnnouncement.value = '';
  srAnnounceTimer = setTimeout(() => {
    liveSrAnnouncement.value = message;
  }, 50);
};

const animateValue = (key: StatKey, targetValue: number) => {
  if (typeof window === 'undefined' || prefersReducedMotion()) {
    animatedStats[key] = targetValue;
    return;
  }

  if (animationFrameIds[key]) {
    cancelAnimationFrame(animationFrameIds[key]!);
  }

  const startValue = animatedStats[key] || 0;
  const diff = targetValue - startValue;
  if (diff === 0) {
    animatedStats[key] = targetValue;
    return;
  }

  const duration = 600;
  const startTime = performance.now();

  const step = (now: number) => {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    animatedStats[key] = Math.round(startValue + diff * eased);

    if (progress < 1) {
      animationFrameIds[key] = requestAnimationFrame(step);
    } else {
      animatedStats[key] = targetValue;
    }
  };

  animationFrameIds[key] = requestAnimationFrame(step);
};

const applyIncomingSnapshot = (
  incoming: Partial<Record<StatKey, number>>,
  options = { notifyDiff: false, isRemote: false }
) => {
  const prev = { ...stats.value };
  const shouldNotify = Boolean(options?.notifyDiff && hasHydratedRemoteStats.value);

  isLoadingStats.value = false;
  statsError.value = false;
  if (options?.isRemote) {
    hasHydratedRemoteStats.value = true;
  }

  const nextTotal = Number(incoming.totalGeral || 0);
  const nextTransito = Number(incoming.infracoesTransito || 0);
  const nextUrbana = Number(incoming.mobilidadeUrbana || 0);
  const nextResolvidos = Number(incoming.resolvidos || 0);

  stats.value = {
    totalGeral: nextTotal,
    infracoesTransito: nextTransito,
    mobilidadeUrbana: nextUrbana,
    resolvidos: nextResolvidos
  };
  animateValue('totalGeral', stats.value.totalGeral);
  animateValue('infracoesTransito', stats.value.infracoesTransito);
  animateValue('mobilidadeUrbana', stats.value.mobilidadeUrbana);
  animateValue('resolvidos', stats.value.resolvidos);

  if (shouldNotify) {
    if (nextResolvidos > prev.resolvidos) {
      triggerPlusOneVisual('resolvidos');
      announceForScreenReader('resolvidos');
    }
    if (nextTransito > prev.infracoesTransito) {
      triggerPlusOneVisual('infracoesTransito');
      triggerPlusOneVisual('totalGeral');
      announceForScreenReader('infracoesTransito');
    }
    if (nextUrbana > prev.mobilidadeUrbana) {
      triggerPlusOneVisual('mobilidadeUrbana');
      triggerPlusOneVisual('totalGeral');
      announceForScreenReader('mobilidadeUrbana');
    }
  }
};

const formatNumber = (val: number) => {
  const num = Number(val) || 0;
  return num.toLocaleString('pt-BR');
};

const formatCompact = (val: number) => {
  const n = Math.max(0, Math.floor(Number(val) || 0));
  if (n < 1000) return n.toLocaleString('pt-BR');
  const [div, suffix] = n >= 1_000_000 ? [1_000_000, 'M'] : [1000, 'k'];
  const short = Math.floor((n / div) * 10) / 10;
  return `${short.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}${suffix}`;
};

let isComponentUnmounted = false;

const loadStatsOnce = async () => {
  isLoadingStats.value = true;
  statsError.value = false;
  try {
    const { fetchMulteiStatsOnce } = await import('~/services/firebaseService');
    if (isComponentUnmounted) return;
    const fresh = await fetchMulteiStatsOnce((cached) => {
      if (!isComponentUnmounted && !hasHydratedRemoteStats.value) {
        applyIncomingSnapshot(cached, { notifyDiff: false, isRemote: false });
      }
    });
    if (!isComponentUnmounted) {
      applyIncomingSnapshot(fresh, { notifyDiff: false, isRemote: true });
    }
  } catch {
    if (!isComponentUnmounted) {
      isLoadingStats.value = false;
      if (!hasHydratedRemoteStats.value) {
        statsError.value = true;
      }
    }
  }
};

onMounted(async () => {
  void loadStatsOnce();

  try {
    const { subscribeToMulteiLiveEvents, subscribeToMulteiStatsDocument } = await import(
      '~/services/firebaseService'
    );
    if (isComponentUnmounted) return;

    unsubscribeStatsDoc = subscribeToMulteiStatsDocument((remoteStats) => {
      applyIncomingSnapshot(remoteStats, { notifyDiff: true, isRemote: true });
    });

    unsubscribeLiveEvents = subscribeToMulteiLiveEvents((evt) => {
      isLoadingStats.value = false;
      statsError.value = false;
      hasHydratedRemoteStats.value = true;
      const { category, delta } = evt;

      if (category === 'infracoesTransito') {
        stats.value.infracoesTransito = Math.max(0, stats.value.infracoesTransito + delta);
        stats.value.totalGeral = Math.max(
          stats.value.infracoesTransito + stats.value.mobilidadeUrbana,
          stats.value.totalGeral + delta
        );
        animateValue('infracoesTransito', stats.value.infracoesTransito);
        animateValue('totalGeral', stats.value.totalGeral);

        if (delta > 0) {
          triggerPlusOneVisual('infracoesTransito');
          triggerPlusOneVisual('totalGeral');
          announceForScreenReader('infracoesTransito');
        }
      } else if (category === 'mobilidadeUrbana') {
        stats.value.mobilidadeUrbana = Math.max(0, stats.value.mobilidadeUrbana + delta);
        stats.value.totalGeral = Math.max(
          stats.value.infracoesTransito + stats.value.mobilidadeUrbana,
          stats.value.totalGeral + delta
        );
        animateValue('mobilidadeUrbana', stats.value.mobilidadeUrbana);
        animateValue('totalGeral', stats.value.totalGeral);

        if (delta > 0) {
          triggerPlusOneVisual('mobilidadeUrbana');
          triggerPlusOneVisual('totalGeral');
          announceForScreenReader('mobilidadeUrbana');
        }
      } else if (category === 'resolvidos') {
        stats.value.resolvidos = Math.max(0, stats.value.resolvidos + delta);
        animateValue('resolvidos', stats.value.resolvidos);

        if (delta > 0) {
          triggerPlusOneVisual('resolvidos');
          announceForScreenReader('resolvidos');
        }
      }
    });
  } catch {
    // Falha silenciosa em caso de erro de carregamento do módulo de estatísticas
  }
});

onBeforeUnmount(() => {
  isComponentUnmounted = true;
  unsubscribeLiveEvents?.();
  unsubscribeStatsDoc?.();
  Object.values(animationFrameIds).forEach((id) => {
    if (id) cancelAnimationFrame(id);
  });
  Object.values(badgeTimers).forEach((id) => {
    if (id) clearTimeout(id);
  });
  Object.values(pulseTimers).forEach((id) => {
    if (id) clearTimeout(id);
  });
  if (srAnnounceTimer) clearTimeout(srAnnounceTimer);
});
</script>

<style scoped>
.sobre-body {
  display: flex;
  flex-direction: column;
  gap: 2.75rem;
}

.hero-header {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.page-title {
  font-size: clamp(1.85rem, 4vw, 2.55rem);
  font-weight: 700;
  color: var(--text, #171c26);
  line-height: 1.18;
  margin: 0;
  text-wrap: balance;
}

.brand-accent {
  color: var(--primary-ink, #86007d);
}

.page-subtitle {
  font-size: 1.05rem;
  color: var(--text-muted, #475466);
  line-height: 1.65;
  max-width: 68ch;
  margin: 0;
}

.section-title {
  font-size: clamp(1.35rem, 2.6vw, 1.65rem);
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0;
  line-height: 1.25;
  scroll-margin-top: 104px;
}

/* Métricas em tempo real */
.metrics-section {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.metrics-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem 1.25rem;
}

.metrics-heading-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.metrics-legend {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--text-muted, #475466);
  max-width: 68ch;
}

.metrics-legend strong {
  color: var(--text, #171c26);
}

.live-indicator {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.8rem;
  border-radius: 9999px;
  background: rgba(80, 164, 86, 0.14);
  color: var(--success-ink, #166534);
  font-size: 0.82rem;
  font-weight: 700;
  white-space: nowrap;
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: currentColor;
}

.stats-error-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem 1rem;
  padding: 0.9rem 1.15rem;
  border-radius: 14px;
  background: var(--warning-bg, #fffbeb);
  border: 1.5px solid var(--warning-border, #d97706);
  color: var(--warning-text, #78350f);
  font-size: 0.92rem;
}

.stats-error-icon {
  color: var(--warning-title, #92400e);
  flex-shrink: 0;
}

.btn-retry-stats {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.45rem 0.95rem;
  border-radius: 9999px;
  border: 1.5px solid var(--warning-title, #92400e);
  background: transparent;
  color: var(--warning-title, #92400e);
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.metric-card {
  background: var(--surface, #ffffff);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.1));
  border-radius: 16px;
  padding: 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  transition: border-color 0.2s ease;
}

.metric-card.is-highlight {
  border-color: rgba(134, 0, 125, 0.35);
}

.metric-card.is-live-pulsing {
  border-color: var(--primary-ink, #86007d);
}

.metric-card-head {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.metric-icon,
.pillar-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  flex-shrink: 0;
}

.metric-icon.is-purple,
.pillar-icon.is-purple {
  background: rgba(134, 0, 125, 0.12);
  color: var(--primary-ink, #86007d);
}

.metric-icon.is-red {
  background: rgba(191, 72, 72, 0.14);
  color: var(--danger-ink, #991b1b);
}

.metric-icon.is-orange {
  background: rgba(200, 120, 68, 0.16);
  color: #9a3412;
}

.metric-icon.is-green,
.pillar-icon.is-green {
  background: rgba(80, 164, 86, 0.15);
  color: var(--success-ink, #166534);
}

.pillar-icon.is-blue {
  background: rgba(107, 146, 200, 0.18);
  color: var(--info-ink, #1e40af);
}

.metric-label {
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0;
}

.metric-number-row {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
}

.metric-number,
.metric-skeleton {
  font-size: clamp(1.9rem, 4vw, 2.5rem);
  font-weight: 700;
  line-height: 1.1;
  color: var(--text, #171c26);
  font-variant-numeric: tabular-nums;
}

.metric-skeleton {
  color: var(--text-muted, #475466);
}

.live-plus-one-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.55rem;
  border-radius: 9999px;
  background: var(--primary, #86007d);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
}

.live-plus-one-badge.is-green {
  background: #166534;
}

.metric-description {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--text-muted, #475466);
  max-width: 52ch;
}

/* Pilares */
.pillars-section {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.pillars-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.pillar-card {
  background: var(--surface, #ffffff);
  border: 1px solid var(--border, rgba(0, 0, 0, 0.1));
  border-radius: 16px;
  padding: 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.pillar-title {
  font-size: 1.04rem;
  font-weight: 700;
  color: var(--text, #171c26);
  margin: 0;
}

.pillar-text {
  font-size: 0.93rem;
  line-height: 1.6;
  color: var(--text-muted, #475466);
  margin: 0;
}

/* Parcerias com o Poder Público */
.partners-section {
  background: var(--surface, #ffffff);
  border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.16));
  border-radius: 20px;
  padding: 1.85rem 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  scroll-margin-top: 104px;
}

.partners-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.partners-text {
  margin: 0;
  font-size: 1rem;
  line-height: 1.65;
  color: var(--text-muted, #475466);
  max-width: 68ch;
}

.partners-text strong {
  color: var(--text, #171c26);
}

.partners-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
  margin-top: 0.35rem;
}

/* Resumo conciso de governança (sem caixas aninhadas) */
.governance-section {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border, rgba(0, 0, 0, 0.12));
  scroll-margin-top: 104px;
}

.governance-lead {
  margin: 0;
  font-size: 1rem;
  line-height: 1.6;
  color: var(--text-muted, #475466);
  max-width: 68ch;
}

.governance-list {
  margin: 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  color: var(--text-muted, #475466);
}

.governance-list li {
  font-size: 0.96rem;
  line-height: 1.6;
  max-width: 68ch;
}

.governance-list strong {
  color: var(--text, #171c26);
}

.governance-link {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  width: fit-content;
  min-height: 44px;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--primary-ink, #86007d);
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1.5px;
}

/* Chamada final */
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
  margin: 0 0 0.6rem;
}

.action-cta-desc {
  font-size: 1rem;
  color: var(--text-muted, #475466);
  max-width: 64ch;
  margin: 0 0 1.4rem;
  line-height: 1.6;
}

.action-cta-buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
}

.btn-cta-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  min-height: 46px;
  padding: 0.75rem 1.45rem;
  border-radius: 9999px;
  background: var(--primary, #86007d);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.95rem;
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
  gap: 0.45rem;
  min-height: 46px;
  padding: 0.75rem 1.35rem;
  border-radius: 9999px;
  background: transparent;
  color: var(--primary-ink, #86007d);
  border: 1.5px solid var(--primary-ink, #86007d);
  font-weight: 700;
  font-size: 0.94rem;
  text-decoration: none;
  transition: background-color 0.15s ease;
}

.btn-cta-secondary:hover {
  background: rgba(134, 0, 125, 0.08);
}

.plus-one-pop-enter-active,
.plus-one-pop-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.plus-one-pop-enter-from,
.plus-one-pop-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

/* Modo escuro — Manual da Marca AAA */
:global([data-theme="dark"] .metric-card.is-highlight) {
  border-color: rgba(246, 135, 212, 0.4);
}

:global([data-theme="dark"] .metric-icon.is-purple),
:global([data-theme="dark"] .pillar-icon.is-purple) {
  background: rgba(246, 135, 212, 0.14);
}

:global([data-theme="dark"] .metric-icon.is-red) {
  background: rgba(255, 163, 163, 0.14);
}

:global([data-theme="dark"] .metric-icon.is-orange) {
  background: rgba(255, 217, 167, 0.14);
  color: #ffd9a7;
}

:global([data-theme="dark"] .metric-icon.is-green),
:global([data-theme="dark"] .pillar-icon.is-green),
:global([data-theme="dark"] .live-indicator) {
  background: rgba(202, 248, 206, 0.14);
}

:global([data-theme="dark"] .pillar-icon.is-blue) {
  background: rgba(208, 228, 255, 0.14);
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

:global([data-theme="dark"] .live-plus-one-badge) {
  background: #f687d4;
  color: #0f121a;
}

:global([data-theme="dark"] .live-plus-one-badge.is-green) {
  background: #caf8ce;
  color: #0f121a;
}

@media (max-width: 760px) {
  .metrics-grid,
  .pillars-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .partners-section,
  .action-cta-card {
    padding: 1.4rem 1.15rem;
  }

  .btn-cta-primary,
  .btn-cta-secondary {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .metric-card,
  .btn-cta-primary,
  .btn-cta-secondary,
  .plus-one-pop-enter-active,
  .plus-one-pop-leave-active {
    transition: none;
  }
}
</style>
