<template>
  <section class="alert-signup" :aria-labelledby="headingId">
    <!-- Estado inicial: só o botão -->
    <button
      v-if="step === 'idle'"
      type="button"
      class="btn-alert-open"
      @click="openForm"
    >
      <span aria-hidden="true">🔔</span>
      <span>Me avise quando resolver</span>
    </button>

    <div v-else class="alert-card">
      <h3 :id="headingId" ref="headingRef" tabindex="-1" class="alert-title">
        <span aria-hidden="true">🔔</span> Me avise quando resolver
      </h3>

      <!-- Passo 1: e-mail + consentimento + anti-robô -->
      <form v-if="step === 'form'" class="alert-form" novalidate @submit.prevent="submitEmail">
        <p class="alert-desc">
          Receba <strong>um único e-mail</strong> quando esta ocorrência for marcada como resolvida. Vamos enviar um código para confirmar o seu e-mail.
        </p>

        <label :for="emailId" class="alert-label">Seu e-mail</label>
        <input
          :id="emailId"
          ref="emailInputRef"
          v-model.trim="email"
          type="email"
          inputmode="email"
          autocomplete="email"
          maxlength="254"
          class="alert-input"
          :aria-invalid="fieldError === 'email' ? 'true' : undefined"
          :aria-describedby="fieldError === 'email' ? errorId : undefined"
          :disabled="isBusy"
          required
        />

        <label class="alert-consent">
          <input
            ref="consentRef"
            v-model="consent"
            type="checkbox"
            :aria-invalid="fieldError === 'consent' ? 'true' : undefined"
            :aria-describedby="fieldError === 'consent' ? errorId : undefined"
            :disabled="isBusy"
          />
          <span>
            Quero receber um único e-mail quando esta ocorrência for resolvida. Li a
            <NuxtLink to="/multei/termos#aviso-resolucao-email" target="_blank" rel="noopener">Política de Privacidade<span class="sr-only"> (abre em nova aba)</span></NuxtLink>.
          </span>
        </label>

        <div v-if="turnstileSiteKey" ref="turnstileRef" class="alert-turnstile"></div>

        <p v-if="errorMessage" :id="errorId" class="alert-error" role="alert">{{ errorMessage }}</p>

        <div class="alert-actions">
          <button type="submit" class="btn-alert-primary" :disabled="isBusy">
            {{ isBusy ? 'Enviando...' : 'Enviar código' }}
          </button>
          <button type="button" class="btn-alert-secondary" :disabled="isBusy" @click="closeForm">
            Cancelar
          </button>
        </div>
      </form>

      <!-- Passo 2: código de 6 dígitos -->
      <form v-else-if="step === 'code'" class="alert-form" novalidate @submit.prevent="submitCode">
        <label :for="codeId" class="alert-label">
          Digite o código de 6 dígitos enviado para {{ maskedEmail }}
        </label>
        <input
          :id="codeId"
          ref="codeInputRef"
          v-model="code"
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          pattern="[0-9]*"
          maxlength="6"
          class="alert-input alert-input-code"
          :aria-invalid="errorMessage ? 'true' : undefined"
          :aria-describedby="errorMessage ? errorId : `${codeId}-hint`"
          :disabled="isBusy"
          @input="code = code.replace(/\D/g, '').slice(0, 6)"
        />
        <p :id="`${codeId}-hint`" class="alert-hint">O código vale por 15 minutos. Confira também a caixa de spam.</p>

        <p v-if="errorMessage" :id="errorId" class="alert-error" role="alert">{{ errorMessage }}</p>
        <p v-if="infoMessage" class="alert-info" role="status">{{ infoMessage }}</p>

        <div class="alert-actions">
          <button type="submit" class="btn-alert-primary" :disabled="isBusy || code.length !== 6">
            {{ isBusy ? 'Confirmando...' : 'Confirmar' }}
          </button>
          <button type="button" class="btn-alert-secondary" :disabled="isBusy || resendIn > 0" @click="resendCode">
            {{ resendIn > 0 ? `Reenviar código (${resendIn}s)` : 'Reenviar código' }}
          </button>
          <button type="button" class="btn-alert-link" :disabled="isBusy" @click="changeEmail">
            Trocar e-mail
          </button>
        </div>
      </form>

      <!-- Concluído -->
      <div v-else-if="step === 'done'" class="alert-done" role="status">
        <p class="alert-desc">
          <span aria-hidden="true">✅</span> Pronto! Você receberá um e-mail quando esta ocorrência for resolvida.
        </p>
        <p class="alert-hint">Para desistir, use o link “Cancelar aviso” do e-mail com o código.</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId } from 'vue';
import {
  confirmResolutionAlertCode,
  requestResolutionAlertCode
} from '~/services/multeiResolutionAlerts';

const props = defineProps<{ ocorrenciaId: string }>();

type Step = 'idle' | 'form' | 'code' | 'done';

const uid = useId();
const headingId = `alert-signup-title-${uid}`;
const emailId = `alert-signup-email-${uid}`;
const codeId = `alert-signup-code-${uid}`;
const errorId = `alert-signup-error-${uid}`;

const config = useRuntimeConfig();
const turnstileSiteKey = computed(() => String(config.public?.turnstileSiteKey || '').trim());

const step = ref<Step>('idle');
const email = ref('');
const consent = ref(false);
const code = ref('');
const maskedEmail = ref('');
const isBusy = ref(false);
const errorMessage = ref('');
const infoMessage = ref('');
const fieldError = ref<'' | 'email' | 'consent'>('');
const resendIn = ref(0);

const headingRef = ref<HTMLElement | null>(null);
const emailInputRef = ref<HTMLInputElement | null>(null);
const consentRef = ref<HTMLInputElement | null>(null);
const codeInputRef = ref<HTMLInputElement | null>(null);
const turnstileRef = ref<HTMLElement | null>(null);

let resendTimer: ReturnType<typeof setInterval> | null = null;
let turnstileWidgetId: string | null = null;
const turnstileToken = ref('');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------------------------------------------------------------------------
// Cloudflare Turnstile (carregado só quando o formulário abre)
// TODO(security): o script da Cloudflare é atualizado continuamente pelo fornecedor e não suporta
// SRI (hash fixo). Carregamos somente da origem oficial challenges.cloudflare.com.
// ---------------------------------------------------------------------------
interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
}

const getTurnstile = (): TurnstileApi | undefined =>
  typeof window === 'undefined' ? undefined : (window as unknown as { turnstile?: TurnstileApi }).turnstile;

let turnstileScriptPromise: Promise<void> | null = null;
const loadTurnstileScript = () => {
  if (typeof window === 'undefined') return Promise.resolve();
  if (getTurnstile()) return Promise.resolve();
  if (turnstileScriptPromise) return turnstileScriptPromise;
  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error('turnstile'));
    };
    document.head.appendChild(script);
  });
  return turnstileScriptPromise;
};

const renderTurnstile = async () => {
  if (!turnstileSiteKey.value) return;
  try {
    await loadTurnstileScript();
    await nextTick();
    const api = getTurnstile();
    if (!turnstileRef.value || !api) return;
    if (turnstileWidgetId) {
      api.remove(turnstileWidgetId);
      turnstileWidgetId = null;
    }
    turnstileToken.value = '';
    turnstileWidgetId = api.render(turnstileRef.value, {
      sitekey: turnstileSiteKey.value,
      language: 'pt-br',
      size: 'flexible',
      callback: (t: string) => {
        turnstileToken.value = t;
      },
      'expired-callback': () => {
        turnstileToken.value = '';
      },
      'error-callback': () => {
        turnstileToken.value = '';
      }
    });
  } catch {
    errorMessage.value = 'Não foi possível carregar a verificação anti-robô. Recarregue a página e tente novamente.';
  }
};

const removeTurnstile = () => {
  const api = getTurnstile();
  if (turnstileWidgetId && api) {
    api.remove(turnstileWidgetId);
  }
  turnstileWidgetId = null;
  turnstileToken.value = '';
};

// ---------------------------------------------------------------------------
// Fluxo
// ---------------------------------------------------------------------------

const resetMessages = () => {
  errorMessage.value = '';
  infoMessage.value = '';
  fieldError.value = '';
};

const openForm = async () => {
  step.value = 'form';
  resetMessages();
  await nextTick();
  emailInputRef.value?.focus();
  void renderTurnstile();
};

const closeForm = () => {
  removeTurnstile();
  step.value = 'idle';
  resetMessages();
};

const startResendCountdown = () => {
  resendIn.value = 60;
  if (resendTimer) clearInterval(resendTimer);
  resendTimer = setInterval(() => {
    resendIn.value = Math.max(0, resendIn.value - 1);
    if (resendIn.value === 0 && resendTimer) {
      clearInterval(resendTimer);
      resendTimer = null;
    }
  }, 1000);
};

const sendCode = async (): Promise<boolean> => {
  const res = await requestResolutionAlertCode({
    ocorrenciaId: props.ocorrenciaId,
    email: email.value,
    turnstileToken: turnstileToken.value
  });
  maskedEmail.value = res.emailMascarado;
  startResendCountdown();
  return true;
};

const submitEmail = async () => {
  if (isBusy.value) return;
  resetMessages();
  if (!EMAIL_RE.test(email.value) || email.value.length > 254) {
    fieldError.value = 'email';
    errorMessage.value = 'Informe um e-mail válido.';
    emailInputRef.value?.focus();
    return;
  }
  if (!consent.value) {
    fieldError.value = 'consent';
    errorMessage.value = 'Para receber o aviso, marque a caixa de consentimento.';
    consentRef.value?.focus();
    return;
  }
  if (turnstileSiteKey.value && !turnstileToken.value) {
    errorMessage.value = 'Aguarde a verificação anti-robô terminar e tente de novo.';
    return;
  }
  isBusy.value = true;
  try {
    await sendCode();
    removeTurnstile();
    code.value = '';
    step.value = 'code';
    await nextTick();
    codeInputRef.value?.focus();
  } catch (err: any) {
    errorMessage.value = err?.message || 'Não foi possível enviar o código agora.';
    // Token do Turnstile é de uso único: gera outro para a próxima tentativa
    void renderTurnstile();
  } finally {
    isBusy.value = false;
  }
};

const resendCode = async () => {
  // Reenviar exige nova verificação anti-robô quando ela está ativa
  if (turnstileSiteKey.value) {
    await changeEmail(true);
    return;
  }
  if (isBusy.value || resendIn.value > 0) return;
  resetMessages();
  isBusy.value = true;
  try {
    await sendCode();
    infoMessage.value = 'Enviamos um novo código. O anterior deixou de valer.';
  } catch (err: any) {
    errorMessage.value = err?.message || 'Não foi possível reenviar o código agora.';
  } finally {
    isBusy.value = false;
  }
};

const changeEmail = async (keepEmail = false) => {
  resetMessages();
  if (!keepEmail) email.value = '';
  code.value = '';
  step.value = 'form';
  await nextTick();
  emailInputRef.value?.focus();
  void renderTurnstile();
};

const submitCode = async () => {
  if (isBusy.value || code.value.length !== 6) return;
  resetMessages();
  isBusy.value = true;
  try {
    await confirmResolutionAlertCode({
      ocorrenciaId: props.ocorrenciaId,
      email: email.value,
      codigo: code.value
    });
    step.value = 'done';
    // Dado pessoal não fica na memória da tela depois de confirmado
    email.value = '';
    code.value = '';
    await nextTick();
    headingRef.value?.focus();
  } catch (err: any) {
    errorMessage.value = err?.message || 'Não foi possível confirmar o código agora.';
    await nextTick();
    codeInputRef.value?.focus();
  } finally {
    isBusy.value = false;
  }
};

onBeforeUnmount(() => {
  if (resendTimer) clearInterval(resendTimer);
  removeTurnstile();
});
</script>

<style scoped>
.alert-signup {
  margin: 0.75rem 0 0.25rem;
}

.btn-alert-open {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 1.1rem;
  border-radius: 9999px;
  border: 1.5px solid rgba(134, 0, 125, 0.35);
  background: rgba(134, 0, 125, 0.06);
  color: var(--primary, #86007D);
  font-weight: 700;
  font-size: 0.9rem;
  font-family: inherit;
  cursor: pointer;
}

.btn-alert-open:hover {
  background: rgba(134, 0, 125, 0.12);
}

.alert-card {
  border: 1.5px solid rgba(134, 0, 125, 0.25);
  border-radius: 14px;
  padding: 0.95rem 1rem;
  background: rgba(134, 0, 125, 0.04);
  text-align: left;
}

.alert-title {
  margin: 0 0 0.5rem;
  font-size: 1rem;
  font-weight: 800;
  color: var(--text, #1e293b);
}

.alert-title:focus {
  outline: none;
}

.alert-title:focus-visible {
  outline: 3px solid var(--primary, #86007D);
  outline-offset: 2px;
  border-radius: 4px;
}

.alert-form {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.alert-desc {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--text, #334155);
}

.alert-label {
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--text, #1e293b);
}

.alert-input {
  width: 100%;
  padding: 0.65rem 0.8rem;
  border-radius: 10px;
  border: 1.5px solid #94a3b8;
  font-size: 0.95rem;
  font-family: inherit;
  background: #ffffff;
  color: #1e293b;
}

.alert-input:focus {
  outline: 3px solid var(--primary, #86007D);
  outline-offset: 1px;
}

.alert-input[aria-invalid='true'] {
  border-color: #dc2626;
}

.alert-input-code {
  max-width: 12rem;
  font-size: 1.35rem;
  letter-spacing: 0.4em;
  font-weight: 800;
  text-align: center;
}

.alert-consent {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--text, #334155);
  cursor: pointer;
}

.alert-consent input {
  margin-top: 0.15rem;
  width: 1.05rem;
  height: 1.05rem;
  flex-shrink: 0;
  accent-color: var(--primary, #86007D);
}

.alert-consent a {
  color: var(--primary, #86007D);
  font-weight: 700;
}

.alert-turnstile {
  min-height: 65px;
}

.alert-hint {
  margin: 0;
  font-size: 0.8rem;
  color: #475569;
}

.alert-error {
  margin: 0;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #991b1b;
  font-size: 0.85rem;
  font-weight: 700;
}

.alert-info {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 700;
  color: #166534;
}

.alert-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.2rem;
}

.btn-alert-primary,
.btn-alert-secondary,
.btn-alert-link {
  padding: 0.55rem 1rem;
  border-radius: 9999px;
  font-size: 0.88rem;
  font-weight: 800;
  font-family: inherit;
  cursor: pointer;
}

.btn-alert-primary {
  border: none;
  background: var(--primary, #86007D);
  color: #ffffff;
}

.btn-alert-secondary {
  border: 1.5px solid #94a3b8;
  background: #ffffff;
  color: #1e293b;
}

.btn-alert-link {
  border: none;
  background: transparent;
  color: var(--primary, #86007D);
  text-decoration: underline;
}

.btn-alert-primary:disabled,
.btn-alert-secondary:disabled,
.btn-alert-link:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-alert-open:focus-visible,
.btn-alert-primary:focus-visible,
.btn-alert-secondary:focus-visible,
.btn-alert-link:focus-visible,
.alert-consent input:focus-visible {
  outline: 3px solid var(--primary, #86007D);
  outline-offset: 2px;
}

.alert-done {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
