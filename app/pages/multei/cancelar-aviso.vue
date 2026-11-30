<template>
  <div class="cancelar-page">
    <div class="cancelar-card">
      <p class="cancelar-kicker">Multei – Vale PCD</p>
      <h1 ref="headingRef" tabindex="-1" class="cancelar-title">Cancelar aviso de resolução</h1>

      <template v-if="state === 'pronto'">
        <p class="cancelar-text">
          Ao confirmar, você deixa de receber o e-mail quando a ocorrência for resolvida e o seu e-mail é excluído na hora.
        </p>
        <p v-if="errorMessage" class="cancelar-error" role="alert">{{ errorMessage }}</p>
        <div class="cancelar-actions">
          <button type="button" class="btn-cancelar" :disabled="isBusy" @click="confirmCancel">
            {{ isBusy ? 'Cancelando...' : 'Confirmar cancelamento' }}
          </button>
          <NuxtLink to="/multei" class="btn-voltar">Voltar ao mapa</NuxtLink>
        </div>
      </template>

      <template v-else-if="state === 'cancelado'">
        <p class="cancelar-text" role="status">
          <span aria-hidden="true">✅</span> Pronto! O aviso foi cancelado e o seu e-mail foi excluído.
        </p>
        <NuxtLink to="/multei" class="btn-voltar">Voltar ao mapa</NuxtLink>
      </template>

      <template v-else-if="state === 'inexistente'">
        <p class="cancelar-text" role="status">
          Este aviso já foi enviado, cancelado ou expirou. Nenhum dado seu está guardado para ele.
        </p>
        <NuxtLink to="/multei" class="btn-voltar">Voltar ao mapa</NuxtLink>
      </template>

      <template v-else-if="state === 'invalido'">
        <p class="cancelar-text" role="alert">
          Link de cancelamento inválido. Abra novamente o link recebido no e-mail com o código.
        </p>
        <NuxtLink to="/multei" class="btn-voltar">Voltar ao mapa</NuxtLink>
      </template>

      <p v-else class="cancelar-text">Carregando...</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { cancelResolutionAlert } from '~/services/multeiResolutionAlerts';

useHead({
  title: 'Cancelar aviso de resolução - Multei | Vale PcD',
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    // O token fica no fragmento (#) da URL e nunca é enviado a terceiros
    { name: 'referrer', content: 'no-referrer' }
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon-multei.svg' },
    { rel: 'shortcut icon', href: '/favicon-multei.svg' }
  ]
});

type State = 'carregando' | 'pronto' | 'cancelado' | 'inexistente' | 'invalido';

const state = ref<State>('carregando');
const isBusy = ref(false);
const errorMessage = ref('');
const headingRef = ref<HTMLElement | null>(null);
let token = '';

onMounted(() => {
  // Token lido do fragmento (#t=...) e removido da barra de endereço/histórico
  const hash = window.location.hash || '';
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const raw = String(params.get('t') || '').trim();
  if (raw) {
    window.history.replaceState(null, '', window.location.pathname);
  }
  token = /^[a-f0-9]{40}\.[A-Za-z0-9_-]{20,64}$/.test(raw) ? raw : '';
  state.value = token ? 'pronto' : 'invalido';
});

const confirmCancel = async () => {
  if (!token || isBusy.value) return;
  isBusy.value = true;
  errorMessage.value = '';
  try {
    const result = await cancelResolutionAlert(token);
    state.value = result === 'cancelado' ? 'cancelado' : 'inexistente';
    token = '';
    await nextTick();
    headingRef.value?.focus();
  } catch (err: any) {
    errorMessage.value = err?.message || 'Não foi possível cancelar agora. Tente novamente.';
  } finally {
    isBusy.value = false;
  }
};
</script>

<style scoped>
.cancelar-page {
  min-height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem 1rem;
}

.cancelar-card {
  max-width: 520px;
  width: 100%;
  background: var(--surface, #ffffff);
  border: 1px solid rgba(134, 0, 125, 0.18);
  border-radius: 18px;
  padding: 2rem 1.75rem;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.05);
}

.cancelar-kicker {
  margin: 0 0 0.5rem;
  font-size: 0.78rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--primary, #86007D);
}

.cancelar-title {
  margin: 0 0 1rem;
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--text, #1e293b);
}

.cancelar-title:focus {
  outline: none;
}

.cancelar-text {
  margin: 0 0 1.25rem;
  font-size: 1rem;
  line-height: 1.6;
  color: var(--text-muted, #475569);
}

.cancelar-error {
  margin: 0 0 1rem;
  padding: 0.6rem 0.8rem;
  border-radius: 10px;
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #991b1b;
  font-weight: 700;
  font-size: 0.9rem;
}

.cancelar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.btn-cancelar,
.btn-voltar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.75rem 1.3rem;
  border-radius: 9999px;
  font-weight: 800;
  font-size: 0.95rem;
  font-family: inherit;
  text-decoration: none;
  cursor: pointer;
}

.btn-cancelar {
  border: none;
  background: #b91c1c;
  color: #ffffff;
}

.btn-cancelar:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-voltar {
  border: 1.5px solid rgba(134, 0, 125, 0.35);
  background: transparent;
  color: var(--primary, #86007D);
}

.btn-cancelar:focus-visible,
.btn-voltar:focus-visible {
  outline: 3px solid var(--primary, #86007D);
  outline-offset: 2px;
}
</style>
