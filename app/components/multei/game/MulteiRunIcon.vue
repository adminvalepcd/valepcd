<template>
  <svg
    class="mr-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="name === 'play'">
      <path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'globe'">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </template>
    <template v-else-if="name === 'arrow-up'">
      <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
    </template>
    <template v-else-if="name === 'arrow-down'">
      <path d="M12 5v14M5.5 12.5 12 19l6.5-6.5" />
    </template>
    <template v-else-if="name === 'phone'">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </template>
    <template v-else-if="name === 'heart'">
      <path
        d="M12 20.5s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.2-7.5 10.2z"
        :fill="filled ? 'currentColor' : 'none'"
      />
    </template>
    <template v-else-if="name === 'help'">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8" />
      <path d="M12 17.2h.01" />
    </template>
    <template v-else-if="name === 'music'">
      <path d="M9 18V5.5l11-2v12.5" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </template>
    <template v-else-if="name === 'music-off'">
      <path d="M9 9.5V18M9 5.5l11-2v9" />
      <circle cx="6.5" cy="18" r="2.5" />
      <path d="M3 3l18 18" />
    </template>
    <template v-else-if="name === 'volume'">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </template>
    <template v-else-if="name === 'volume-off'">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </template>
    <template v-else-if="name === 'share'">
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="M8.3 10.8l7.4-4M8.3 13.2l7.4 4" />
    </template>
    <template v-else-if="name === 'refresh'">
      <path d="M20 11a8 8 0 0 0-14.3-4.6L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.6L20 15.5M20 20v-4.5h-4.5" />
    </template>
    <template v-else-if="name === 'home'">
      <path d="M4 11.5 12 4l8 7.5M6 10v10h12V10" />
    </template>
    <template v-else-if="name === 'trophy'">
      <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.5 3.5M16 6h3.5A3 3 0 0 1 16 9.5M12 13v4M8.5 20h7M10 17h4" />
    </template>
    <template v-else-if="name === 'rotate'">
      <rect x="3" y="8" width="13" height="9" rx="2" />
      <path d="M14 3.5a6.5 6.5 0 0 1 6.5 6.5M18.5 8l2 2 2-2" />
    </template>
    <template v-else-if="name === 'arrow-left'">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </template>
    <template v-else-if="name === 'close'">
      <path d="M6 6l12 12M18 6 6 18" />
    </template>
  </svg>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    name:
      | 'play'
      | 'arrow-left'
      | 'globe'
      | 'arrow-up'
      | 'arrow-down'
      | 'phone'
      | 'heart'
      | 'help'
      | 'music'
      | 'music-off'
      | 'volume'
      | 'volume-off'
      | 'share'
      | 'refresh'
      | 'home'
      | 'trophy'
      | 'rotate'
      | 'close';
    size?: number;
    strokeWidth?: number;
    filled?: boolean;
  }>(),
  { size: 20, strokeWidth: 2, filled: false }
);
</script>

<style scoped>
.mr-icon {
  display: block;
  flex-shrink: 0;
}
</style>
