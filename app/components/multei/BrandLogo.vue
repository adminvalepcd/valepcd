<template>
  <NuxtLink to="/multei" class="multei-brand-logo" aria-label="Multei: ir para o mapa">
    <!-- Logo roxa em fundo branco (tema claro) / logo branca em fundo preto (tema escuro) -->
    <img
      class="logo-img multei-logo-light"
      src="/images/multei/logo-multei.webp"
      alt=""
      width="704"
      height="266"
      decoding="async"
    />
    <img
      class="logo-img multei-logo-dark"
      src="/images/multei/logo-multei-dark.webp"
      alt=""
      width="704"
      height="266"
      decoding="async"
    />
  </NuxtLink>
</template>

<style scoped>
.multei-brand-logo {
  display: block;
  width: fit-content;
  margin: 0 auto 1.5rem;
  border-radius: 16px;
  line-height: 0;
}

.multei-brand-logo:focus-visible {
  outline: 3px solid var(--primary, #86007D);
  outline-offset: 4px;
}

.logo-img {
  display: block;
  width: clamp(170px, 40vw, 230px);
  height: auto;
  border-radius: 16px;
}

.multei-logo-light {
  background: #ffffff;
}

.multei-logo-dark {
  display: none;
  background: #000000;
}

:global([data-theme="dark"]) .multei-logo-light,
:global(.theme-dark) .multei-logo-light {
  display: none;
}

:global([data-theme="dark"]) .multei-logo-dark,
:global(.theme-dark) .multei-logo-dark {
  display: block;
}
</style>
