<template>
  <span class="copy-code-control">
    <button
      type="button"
      class="btn-copy-code"
      :class="{ 'is-copied': copyState === 'copied' }"
      :aria-label="buttonAriaLabel"
      @click="handleCopy"
    >
      <PanelIcon :name="copyState === 'copied' ? 'check' : 'copy'" :size="14" />
      <span>{{ copyState === 'copied' ? 'Código copiado' : label }}</span>
    </button>
    <span v-if="copyState === 'fallback'" class="copy-code-fallback" role="status">
      Copie manualmente: <code class="copy-code-raw">{{ code }}</code>
    </span>
    <span v-else-if="copyState === 'copied'" class="sr-only" role="status">
      Código {{ code }} copiado para a área de transferência.
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import PanelIcon from './PanelIcon.vue';

const props = withDefaults(
  defineProps<{
    code?: string;
    label?: string;
    subject?: string;
  }>(),
  {
    code: '',
    label: 'Copiar código',
    subject: 'da ocorrência'
  }
);

const copyState = ref<'idle' | 'copied' | 'fallback'>('idle');
let resetTimer: ReturnType<typeof setTimeout> | null = null;

const buttonAriaLabel = computed(() =>
  props.code ? `Copiar código ${props.subject}: ${props.code}` : `Copiar código ${props.subject}`
);

function clearTimer() {
  if (resetTimer) {
    clearTimeout(resetTimer);
    resetTimer = null;
  }
}

watch(
  () => props.code,
  () => {
    clearTimer();
    copyState.value = 'idle';
  }
);

async function handleCopy() {
  const value = String(props.code || '').trim();
  if (!value) return;
  clearTimer();

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      copyState.value = 'copied';
      resetTimer = setTimeout(() => {
        copyState.value = 'idle';
      }, 2500);
      return;
    }
  } catch {
    // Fallback visível para seleção manual
  }

  copyState.value = 'fallback';
}

onBeforeUnmount(clearTimer);
</script>
