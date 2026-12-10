<template>
  <div class="photo-guides">
    <div class="photo-comparison-grid">
      <!-- 1. Foto recomendada -->
      <article class="guide-card is-good">
        <div class="guide-card-head">
          <span class="guide-status-badge is-good">
            <MulteiIcon name="check-circle" :size="16" />
            <span>Foto recomendada</span>
          </span>
        </div>

        <figure class="guide-figure">
          <svg
            class="guide-svg"
            viewBox="0 0 320 180"
            role="img"
            aria-labelledby="svg-good-title svg-good-desc"
          >
            <title id="svg-good-title">Exemplo de foto recomendada em plano aberto</title>
            <desc id="svg-good-desc">
              Ilustração em plano aberto mostrando um carro estacionado inteiro dentro de uma vaga reservada, com a placa vertical de sinalização PcD à esquerda e o símbolo de acessibilidade pintado no asfalto ao lado do veículo.
            </desc>
            <!-- Fundo / calçada / asfalto -->
            <rect x="0" y="0" width="320" height="180" rx="12" class="svg-sky" />
            <rect x="0" y="96" width="320" height="22" class="svg-sidewalk" />
            <rect x="0" y="118" width="320" height="62" class="svg-road" />

            <!-- Faixas da vaga no chão -->
            <line x1="68" y1="122" x2="40" y2="174" class="svg-lane" stroke-width="3" />
            <line x1="252" y1="122" x2="280" y2="174" class="svg-lane" stroke-width="3" />

            <!-- Pintura PcD no asfalto -->
            <rect x="74" y="138" width="44" height="28" rx="4" class="svg-pcd-box" />
            <circle cx="96" cy="145" r="3" fill="#ffffff" />
            <path d="M96 149 v6 h6 l3 5 M92 153 a5 5 0 1 0 6 6" stroke="#ffffff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />

            <!-- Poste e placa vertical PcD -->
            <rect x="44" y="56" width="4" height="52" class="svg-pole" />
            <rect x="28" y="20" width="36" height="44" rx="5" class="svg-sign-bg" stroke-width="2" />
            <rect x="33" y="25" width="26" height="22" rx="3" class="svg-pcd-box" />
            <circle cx="46" cy="31" r="2.3" fill="#ffffff" />
            <path d="M46 34.5 v4.5 h4.5 l2 3.5 M43 37.5 a3.8 3.8 0 1 0 4.5 4.5" stroke="#ffffff" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" />
            <rect x="35" y="51" width="22" height="5" rx="2" class="svg-sign-bar" />

            <!-- Carro inteiro enquadrado na vaga -->
            <path d="M132 134 h112 l-10 -24 h-88 z" class="svg-car-body" />
            <rect x="122" y="128" width="132" height="28" rx="8" class="svg-car-body" />
            <path d="M144 114 h64 l7 14 h-78 z" class="svg-car-window" />
            <circle cx="148" cy="156" r="10" class="svg-wheel" />
            <circle cx="228" cy="156" r="10" class="svg-wheel" />
            <!-- Placa visível -->
            <rect x="172" y="140" width="32" height="10" rx="2" class="svg-plate" />
            <line x1="177" y1="145" x2="199" y2="145" class="svg-plate-text" stroke-width="2" />

            <!-- Cantoneiras de enquadramento aberto -->
            <path d="M14 28 V14 H28 M292 14 H306 V28 M14 152 V166 H28 M292 166 H306 V152" class="svg-frame-good" stroke-width="2.5" fill="none" stroke-linecap="round" />
          </svg>
          <figcaption class="guide-caption">
            Plano aberto: o carro, a placa vertical ou a pintura PcD no chão aparecem juntos no mesmo quadro.
          </figcaption>
        </figure>

        <p class="guide-text">
          Mostra o carro ocupando a vaga <strong>e</strong> o símbolo de acessibilidade, no asfalto ou na placa ao
          fundo. Em mobilidade urbana, mostre o obstáculo e um pouco da calçada ou rua em volta.
        </p>
      </article>

      <!-- 2. Foto que pode ser recusada -->
      <article class="guide-card is-bad">
        <div class="guide-card-head">
          <span class="guide-status-badge is-bad">
            <MulteiIcon name="alert-triangle" :size="16" />
            <span>Foto que pode ser recusada</span>
          </span>
        </div>

        <figure class="guide-figure">
          <svg
            class="guide-svg"
            viewBox="0 0 320 180"
            role="img"
            aria-labelledby="svg-bad-title svg-bad-desc"
          >
            <title id="svg-bad-title">Exemplo de foto fechada demais que pode ser recusada</title>
            <desc id="svg-bad-desc">
              Ilustração em plano muito fechado mostrando apenas o para-choque traseiro e a lanterna de um carro ocupando quase todo o quadro, sem mostrar nenhuma placa de sinalização PcD, pintura de vaga ou contexto da rua.
            </desc>
            <rect x="0" y="0" width="320" height="180" rx="12" class="svg-sky" />
            <rect x="0" y="146" width="320" height="34" class="svg-road" />

            <!-- Recorte muito fechado só da traseira/para-choque -->
            <rect x="-18" y="24" width="356" height="132" rx="18" class="svg-car-body" />
            <rect x="18" y="38" width="284" height="44" rx="8" class="svg-car-window" />
            <rect x="12" y="96" width="54" height="22" rx="5" class="svg-taillight" />
            <rect x="254" y="96" width="54" height="22" rx="5" class="svg-taillight" />
            <rect x="116" y="102" width="88" height="24" rx="4" class="svg-plate" />
            <line x1="130" y1="114" x2="190" y2="114" class="svg-plate-text" stroke-width="3" />

            <!-- Marca de alerta no canto -->
            <circle cx="282" cy="34" r="16" class="svg-badge-bad" />
            <path d="M276 28 L288 40 M288 28 L276 40" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />

            <!-- Cantoneiras de enquadramento recusado -->
            <path d="M14 28 V14 H28 M292 14 H306 V28 M14 152 V166 H28 M292 166 H306 V152" class="svg-frame-bad" stroke-width="2.5" fill="none" stroke-linecap="round" />
          </svg>
          <figcaption class="guide-caption">
            Close excessivo: aparece só o para-choque ou vidro do carro, sem mostrar a sinalização da vaga.
          </figcaption>
        </figure>

        <p class="guide-text">
          Foto muito fechada, só no para-choque ou no vidro, sem mostrar que o local é uma vaga reservada. Fotos
          escuras ou tremidas também dificultam a validação automática.
        </p>
      </article>
    </div>

    <!-- 3. Segunda foto (infração de trânsito) -->
    <article class="guide-card is-second">
      <div class="second-photo-layout">
        <figure class="guide-figure second-photo-figure">
          <svg
            class="guide-svg"
            viewBox="0 0 320 180"
            role="img"
            aria-labelledby="svg-second-title svg-second-desc"
          >
            <title id="svg-second-title">Exemplo de segunda foto pela frente do veículo</title>
            <desc id="svg-second-desc">
              Ilustração da vista frontal de um carro estacionado em vaga PcD, destacando o painel atrás do para-brisa sem credencial visível e a placa dianteira legível para a validação automática antes do desfoque.
            </desc>
            <rect x="0" y="0" width="320" height="180" rx="12" class="svg-sky" />
            <rect x="0" y="118" width="320" height="62" class="svg-road" />

            <!-- Carro de frente -->
            <path d="M96 106 L112 58 H208 L224 106 Z" class="svg-car-body" />
            <path d="M118 65 H202 L214 100 H106 Z" class="svg-car-window" />
            <!-- Destaque no painel vazio (sem credencial) -->
            <rect x="128" y="84" width="64" height="14" rx="4" class="svg-dash-highlight" stroke-dasharray="4 3" stroke-width="2" />
            <rect x="82" y="102" width="156" height="44" rx="10" class="svg-car-body" />
            <!-- Faróis -->
            <rect x="92" y="112" width="26" height="12" rx="4" class="svg-headlight" />
            <rect x="202" y="112" width="26" height="12" rx="4" class="svg-headlight" />
            <!-- Grade e placa dianteira -->
            <rect x="132" y="114" width="56" height="12" rx="3" class="svg-wheel" />
            <rect x="136" y="131" width="48" height="11" rx="2" class="svg-plate" />
            <line x1="143" y1="136.5" x2="177" y2="136.5" class="svg-plate-text" stroke-width="2" />
            <!-- Rodas -->
            <rect x="92" y="144" width="22" height="16" rx="4" class="svg-wheel" />
            <rect x="206" y="144" width="22" height="16" rx="4" class="svg-wheel" />

            <!-- Seta indicando painel sem credencial -->
            <line x1="252" y1="54" x2="196" y2="86" class="svg-frame-accent" stroke-width="2.2" stroke-linecap="round" />
            <circle cx="256" cy="52" r="10" class="svg-badge-accent" />
            <path d="M256 47 v10 M251 52 h10" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
          </svg>
          <figcaption class="guide-caption">
            Vista frontal destacando o painel sem credencial e a placa visível para conferência automática.
          </figcaption>
        </figure>

        <div class="second-photo-copy">
          <span class="guide-status-badge is-accent">
            <MulteiIcon name="plus" :size="16" />
            <span>Segunda foto (infração de trânsito)</span>
          </span>
          <p class="guide-text">
            Se a 1ª foto mostra só a <strong>traseira do carro</strong> (exceto motos), toque em
            <strong>“Adicionar outra”</strong> e fotografe a <strong>frente, mostrando o painel sem a credencial</strong>.
            Isso dá mais credibilidade à ocorrência.
          </p>
          <p class="guide-text">
            As duas fotos precisam ser de <strong>ângulos diferentes</strong> e mostrar a <strong>placa legível</strong>.
            A validação automática confere se é o mesmo veículo e depois desfoca placas e rostos. Esses dados
            <strong>não são salvos</strong>.
          </p>
        </div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.photo-guides {
  --illus-sky: #f1f5f9;
  --illus-sidewalk: #e2e8f0;
  --illus-road: #cbd5e1;
  --illus-lane: #ffffff;
  --illus-pole: #64748b;
  --illus-sign-bg: #ffffff;
  --illus-sign-stroke: #334155;
  --illus-sign-bar: #94a3b8;
  --illus-pcd: #395780;
  --illus-car: #475569;
  --illus-window: #cbd5e1;
  --illus-wheel: #1e293b;
  --illus-plate: #ffffff;
  --illus-plate-text: #334155;
  --illus-good: #2e7d32;
  --illus-bad: #bf4848;
  --illus-accent: #86007d;
  --illus-headlight: #ffec8c;

  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.photo-comparison-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem;
}

.guide-card {
  background: var(--surface, #ffffff);
  border: 1.5px solid var(--border, rgba(0, 0, 0, 0.1));
  border-radius: 18px;
  padding: 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.guide-card.is-good {
  border-color: rgba(80, 164, 86, 0.45);
}

.guide-card.is-bad {
  border-color: rgba(191, 72, 72, 0.45);
}

.guide-card.is-second {
  border-color: rgba(134, 0, 125, 0.3);
}

.guide-card-head {
  display: flex;
  align-items: center;
}

.guide-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  width: fit-content;
  padding: 0.35rem 0.8rem;
  border-radius: 9999px;
  font-size: 0.88rem;
  font-weight: 700;
}

.guide-status-badge.is-good {
  background: rgba(80, 164, 86, 0.15);
  color: var(--success-ink, #166534);
}

.guide-status-badge.is-bad {
  background: rgba(191, 72, 72, 0.14);
  color: var(--danger-ink, #991b1b);
}

.guide-status-badge.is-accent {
  background: rgba(134, 0, 125, 0.12);
  color: var(--primary-ink, #86007d);
}

.guide-figure {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.guide-svg {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 12px;
  border: 1px solid var(--border, rgba(0, 0, 0, 0.08));
}

.svg-sky { fill: var(--illus-sky); }
.svg-sidewalk { fill: var(--illus-sidewalk); }
.svg-road { fill: var(--illus-road); }
.svg-lane { stroke: var(--illus-lane); }
.svg-pole { fill: var(--illus-pole); }
.svg-sign-bg { fill: var(--illus-sign-bg); stroke: var(--illus-sign-stroke); }
.svg-sign-bar { fill: var(--illus-sign-bar); }
.svg-pcd-box { fill: var(--illus-pcd); }
.svg-car-body { fill: var(--illus-car); }
.svg-car-window { fill: var(--illus-window); }
.svg-wheel { fill: var(--illus-wheel); }
.svg-plate { fill: var(--illus-plate); }
.svg-plate-text { stroke: var(--illus-plate-text); }
.svg-taillight { fill: var(--illus-bad); }
.svg-headlight { fill: var(--illus-headlight); }
.svg-frame-good { stroke: var(--illus-good); }
.svg-frame-bad { stroke: var(--illus-bad); }
.svg-badge-bad { fill: var(--illus-bad); }
.svg-frame-accent { stroke: var(--illus-accent); }
.svg-badge-accent { fill: var(--illus-accent); }
.svg-dash-highlight { fill: rgba(134, 0, 125, 0.18); stroke: var(--illus-accent); }

.guide-caption {
  font-size: 0.86rem;
  line-height: 1.45;
  color: var(--text-muted, #475466);
  max-width: 68ch;
}

.guide-text {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.6;
  color: var(--text, #171c26);
  max-width: 68ch;
}

.second-photo-layout {
  display: grid;
  grid-template-columns: minmax(220px, 300px) minmax(0, 1fr);
  gap: 1.35rem;
  align-items: start;
}

.second-photo-copy {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

:global([data-theme="dark"] .photo-guides) {
  --illus-sky: #111827;
  --illus-sidewalk: #1e293b;
  --illus-road: #334155;
  --illus-lane: #cbd5e1;
  --illus-pole: #94a3b8;
  --illus-sign-bg: #1e293b;
  --illus-sign-stroke: #cbd5e1;
  --illus-sign-bar: #94a3b8;
  --illus-pcd: #6b92c8;
  --illus-car: #94a3b8;
  --illus-window: #1e293b;
  --illus-wheel: #0f172a;
  --illus-plate: #f8fafc;
  --illus-plate-text: #0f172a;
  --illus-good: #caf8ce;
  --illus-bad: #ffa3a3;
  --illus-accent: #f687d4;
}

:global([data-theme="dark"] .guide-card.is-good) {
  border-color: rgba(202, 248, 206, 0.35);
}

:global([data-theme="dark"] .guide-card.is-bad) {
  border-color: rgba(255, 163, 163, 0.38);
}

:global([data-theme="dark"] .guide-card.is-second) {
  border-color: rgba(246, 135, 212, 0.35);
}

:global([data-theme="dark"] .guide-status-badge.is-good) {
  background: rgba(202, 248, 206, 0.14);
}

:global([data-theme="dark"] .guide-status-badge.is-bad) {
  background: rgba(255, 163, 163, 0.14);
}

:global([data-theme="dark"] .guide-status-badge.is-accent) {
  background: rgba(246, 135, 212, 0.14);
}

:global([data-theme="dark"] .svg-dash-highlight) {
  fill: rgba(246, 135, 212, 0.22);
}

@media (max-width: 760px) {
  .photo-comparison-grid,
  .second-photo-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
