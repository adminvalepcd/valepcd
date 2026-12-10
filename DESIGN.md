---
name: Vale PCD & Multei
description: Sistema visual acessível da ONG Vale PCD e da plataforma cívica Multei, baseado no Manual da Marca oficial.
colors:
  primary-magenta: "#86007D"
  primary-magenta-hover: "#A8009D"
  primary-ink-dark: "#F687D4"
  aux-red: "#BF4848"
  aux-orange: "#C87844"
  aux-yellow: "#D8CC5C"
  aux-gold: "#DDB53F"
  aux-green: "#50A456"
  aux-blue: "#6B92C8"
  aux-blue-dark: "#395780"
  tertiary-pink: "#F687D4"
  tertiary-red: "#FFA3A3"
  tertiary-orange: "#FFD9A7"
  tertiary-yellow: "#FFEC8C"
  tertiary-green: "#CAF8CE"
  tertiary-blue: "#D0E4FF"
  light-bg: "#F8FAFC"
  light-surface: "#FFFFFF"
  light-text: "#171C26"
  light-text-muted: "#475466"
  dark-bg: "#0F121A"
  dark-surface: "#171C26"
  dark-surface-elevated: "#1E2534"
  dark-text: "#F8FAFC"
  dark-text-muted: "#E2E8F0"
  neutral-gray: "#848484"
typography:
  display:
    fontFamily: "Poppins, system-ui, -apple-system, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Poppins, system-ui, -apple-system, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Poppins, system-ui, -apple-system, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "0em"
  body:
    fontFamily: "Poppins, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
  label:
    fontFamily: "Poppins, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.01em"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.82rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  sm: "6px"
  md: "12px"
  lg: "20px"
  full: "9999px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "3rem"
  2xl: "4.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary-magenta}"
    textColor: "{colors.light-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0.75rem 1.5rem"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.primary-magenta-hover}"
    textColor: "{colors.light-surface}"
  button-secondary:
    backgroundColor: "{colors.light-surface}"
    textColor: "{colors.primary-magenta}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0.7rem 1.35rem"
    height: "44px"
  card-surface:
    backgroundColor: "{colors.light-surface}"
    textColor: "{colors.light-text}"
    rounded: "{rounded.lg}"
    padding: "1.5rem"
  nav-tab:
    backgroundColor: "{colors.light-surface}"
    textColor: "{colors.light-text-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0.55rem 1rem"
    height: "44px"
  nav-tab-active:
    backgroundColor: "{colors.primary-magenta}"
    textColor: "{colors.light-surface}"
---

# Design System: Vale PCD & Multei

## Overview

**Creative North Star: "Acolhimento Cívico Acessível"**

O sistema visual do Vale PCD e da plataforma Multei nasce diretamente do Manual da Marca oficial da ONG: formas arredondadas e amigáveis, cor magenta institucional firme sobre superfícies limpas e uma família tipográfica única (Poppins) escolhida por conforto visual e acessibilidade. Na web e no aplicativo Multei, a estética serve primeiro à leitura clara, ao protagonismo de pessoas com deficiência LGBTI+ e à credibilidade cívica diante de cidadãos, empresas e poder público.

Em vez de efeitos decorativos de marketing — como gradientes índigo genéricos, halos difusos ou emojis de sistema soltos — o sistema aposta em blocos chapados bem definidos, ícones SVG padronizados (`MulteiIcon`), contraste mínimo WCAG AA (meta AAA em leitura e modo escuro) e codificação semântica por cor herdada da bandeira LGBTQIA+ suavizada no manual.

**Key Characteristics:**
- Paleta institucional ancorada no magenta `#86007D` com cores auxiliares suavizadas para conforto visual.
- Modo escuro acessível sem inversão artificial, usando a versão negativa branca da marca e a paleta terciária pastel oficial (`#F687D4`, `#CAF8CE`, `#FFD9A7`, `#D0E4FF`, `#FFEC8C`) com contraste AAA.
- Tipografia 100% em `Poppins` com medidas escaláveis em `rem`/`em` que respeitam a configuração de fonte do aparelho no mobile.
- Navegação editorial limpa, previsível e sem cards aninhados para páginas de leitura (`Read` mode) e ferramentas (`Operate` mode).

## Colors

A paleta une autoridade cívica e acolhimento humano, derivando da bandeira LGBTQIA+ suavizada para conforto ocular de pessoas com baixa visão ou daltonismo (Manual da Marca, p. 9 e p. 16).

### Primary
- **Magenta Vale PCD** (`colors.primary-magenta`): Cor assinatura da ONG e do Multei; transmite prosperidade, nobreza e respeito. Usada em botões primários, links no modo claro, contorno de marca e estados ativos.
- **Magenta Hover** (`colors.primary-magenta-hover`): Estado de foco/hover sobre ações primárias no tema claro.
- **Rosa Terciário Acessível** (`colors.primary-ink-dark`): Tinta oficial da família magenta para textos, links, ícones e rótulos no modo escuro (contraste 7.59:1 a 8.32:1 sobre superfícies escuras, nível WCAG AAA).

### Secondary
- **Vermelho Suavizado** (`colors.aux-red`): Alertas de erro, infrações críticas ou recusa de validação.
- **Laranja Energia** (`colors.aux-orange`): Mobilidade urbana, atenção e foco visual de destaque.
- **Amarelo / Dourado** (`colors.aux-yellow`, `colors.aux-gold`): Avisos informativos e notas de atenção (sempre combinado com texto escuro de alto contraste no claro).
- **Verde Perseverança** (`colors.aux-green`): Ocorrências resolvidas, confirmação e sucesso.
- **Azul Calma** (`colors.aux-blue`, `colors.aux-blue-dark`): Conteúdo institucional, governança, links secundários e suporte.

### Tertiary
- **Pastéis Oficiais do Manual** (`colors.tertiary-pink`, `colors.tertiary-red`, `colors.tertiary-orange`, `colors.tertiary-yellow`, `colors.tertiary-green`, `colors.tertiary-blue`): Criados no Manual da Marca (p. 20) para marcadores e tags; no modo escuro, funcionam como tintas de texto/ícone de altíssimo contraste (8:1 a 15:1) sobre `#0F121A` e `#171C26`.

### Neutral
- **Claro** (`colors.light-bg`, `colors.light-surface`, `colors.light-text`, `colors.light-text-muted`): Fundo levemente frio, cartões brancos nítidos e tipografia carvão com alto contraste.
- **Escuro** (`colors.dark-bg`, `colors.dark-surface`, `colors.dark-surface-elevated`, `colors.dark-text`, `colors.dark-text-muted`): Superfícies ardósia profundas sem preto puro ofuscante, garantindo legibilidade confortável para pessoas com fotofobia.
- **Cinza Neutro** (`colors.neutral-gray`): Aplicações monocromáticas neutras previstas no manual (p. 10–11).

### Named Rules
**The Brand Manual Dark-Ink Rule.** Nunca aplicar `#86007D` ou `#B800AB` como cor de texto sobre fundos escuros. Textos, links e ícones de acento no modo escuro usam obrigatoriamente a paleta terciária pastel oficial (`#F687D4`, `#CAF8CE`, `#FFD9A7`, `#D0E4FF`, `#FFEC8C`) ou branco `#FFFFFF`.

**The No-Unfriendly-Overlap Rule.** Conforme a página 16 do Manual da Marca, nunca sobrepor duas cores auxiliares saturadas diretamente entre si (ex.: vermelho sobre verde, laranja sobre azul, roxo sobre vermelho); sobre superfícies coloridas saturadas, usar apenas branco `#FFFFFF` ou preto `#000000` com contraste ≥4.5:1.

## Typography

**Display Font:** Poppins (fallback: `system-ui, -apple-system, sans-serif`)
**Body Font:** Poppins (fallback: `system-ui, -apple-system, sans-serif`)
**Mono Font:** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` (restrita a códigos de ocorrência e identificadores copiáveis no painel administrativo)

**Character:** Geométrica arredondada, acolhedora e de alta legibilidade, conforme definição oficial do Manual da Marca (p. 6): **Negrito (700) para títulos** e **Regular (400) para textos**, com Semibold (600) reservado a controles e rótulos.

### Hierarchy
- **Display** (700, `clamp(1.75rem, 3.6vw, 2.5rem)`, line-height `1.15`): Títulos `<h1>` de páginas institucionais e informativas.
- **Headline** (700, `clamp(1.3rem, 2.4vw, 1.65rem)`, line-height `1.25`): Títulos `<h2>` de seções principais.
- **Title** (700, `1.1rem`–`1.2rem`, line-height `1.35`): Títulos `<h3>` de subseções, cláusulas e cartões.
- **Body** (400, `1rem`, line-height `1.65`): Prosa contínua em modo `Read`, sempre limitada a `65ch`–`72ch` no desktop.
- **Label** (600, `0.875rem`–`0.95rem`, line-height `1.3`): Botões, abas, links de navegação e rótulos de formulário.
- **Mono** (500, `0.8rem`–`0.82rem`, line-height `1.4`): Exclusivamente códigos de ocorrência e identificadores copiáveis no painel do Multei (nunca como decoração).

### Named Rules
**The Native-Scale Rule.** Toda tipografia de interface e leitura usa unidades relativas (`rem`/`em`). No mobile e no PWA standalone (`/multei/app/*`), o tamanho da letra acompanha a preferência nativa do aparelho sem controles artificiais redundantes.

**The 70ch Reading Measure Rule.** Parágrafos e listas de leitura em páginas informativas (`Read` mode) nunca ultrapassam `72ch` de largura, reduzindo fadiga ocular para pessoas com dislexia, TDAH ou baixa visão.

## Layout

- **Largura editorial única (páginas informativas do Multei):** Contêiner principal de `920px` (com prosa interna limitada a `68ch`–`72ch`) e padding lateral responsivo de `1rem` no mobile até `1.5rem` no desktop.
- **Shell compartilhado (`MulteiInfoShell`):** Todas as 5 páginas informativas do Multei permanecem independentes (evitando sobrecarga cognitiva), mas compartilham barra de retorno padronizada (`← Voltar ao Mapa`), marca `<MulteiBrandLogo />` no eixo esquerdo e barra horizontal de navegação irmã com `aria-current="page"`.
- **Ancoragem segura:** Todo heading ancorado (`id="..."`) define `scroll-margin-top: 104px` no desktop e `84px` no mobile para nunca colidir sob o cabeçalho fixo.
- **Alvos de toque:** Todo botão, aba, breadcrumb, resumo `<summary>` e link de navegação garante mínimo de `44×44px` de área clicável.

## Elevation & Depth

O sistema é **plano por padrão com camadas tonais e bordas nítidas** (inspirado nos contornos limpos do Manual da Marca). Sombras aparecem apenas com deslocamento suave em cartões elevados ou interação `:hover`, sem brilhos neon ou halos radiais decorativos.

### Shadow Vocabulary
- **Subtle Surface** (`box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08)`): Elevação leve para cartões interativos no tema claro.
- **Elevated Hover** (`box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12)`): Resposta tátil suave em hover de cartões clicáveis ou cabeçalhos flutuantes.
- **Dark Surface** (`box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35)`): Separação discreta em modo escuro, sempre acompanhada de borda visível (`1px solid rgba(255, 255, 255, 0.14)`).

### Named Rules
**The Flat-Hierarchy Rule.** Nunca aninhar cartões com borda/sombra dentro de outro cartão com borda/sombra. Seções longas usam fundo da página + divisórias finas ou um único nível de cartão limpo.

## Shapes

- **Pílulas (`9999px`):** Botões de ação, links de navegação de topo e abas de subnavegação.
- **Cartões principais (`16px`–`20px`):** Blocos estruturais de conteúdo, caixas de informação e modais.
- **Controles e campos (`10px`–`12px`):** `<select>`, inputs, emblemas numéricos e avisos inline.
- **Sem barras unilaterais grossas:** Evitar `border-left: 5px` ou `border-top: 6px` em caixas arredondadas; diferenciar estados usando borda completa sutil, fundo tonal suave e ícone SVG dedicado.

## Components

### Buttons
- **Shape:** Pílula completa (`9999px`), altura mínima `44px`.
- **Primary:** Fundo magenta `#86007D` com texto `#FFFFFF` (claro) e fundo `#F687D4` com texto `#171C26` ou `#86007D` com borda clara nítida (escuro — sempre ≥7:1).
- **Hover / Focus:** Transição rápida (`150ms–200ms`), anel `:focus-visible` duplo ou de contraste ≥3:1 (`#86007D` no claro, `#F687D4` no escuro).
- **Secondary:** Fundo `var(--surface)`, borda nítida e texto `var(--primary-ink)`.

### Navigation (`MulteiInfoShell`)
- **Style:** Linha superior com `← Voltar ao Mapa`, marca Multei (negativa branca no escuro, linkando via `resolveMulteiRoutePath`) e trilha horizontal de 5 links irmãos (`Sobre`, `Como usar`, `O que registrar`, `Credencial`, `Termos`) com `aria-current="page"` em preenchimento sólido.

### Cards / Containers
- **Corner Style:** `16px`–`20px` em superfícies planas de um único nível.
- **Background:** `var(--surface)` com borda `1px solid var(--border)` (`rgba(255,255,255,0.14)` no modo escuro).
- **Internal Padding:** `1.25rem` mobile / `1.75rem` desktop.

### Inputs / Fields
- **Style:** Fundo `var(--surface)`, texto `var(--text)`, borda `1.5px solid var(--border-strong)`, raio `12px`, altura mínima `48px`.
- **Focus:** Borda e outline `3px solid var(--focus-ring)` com `outline-offset: 2px`.

### Signature Component: Ilustrações Didáticas de Enquadramento
- **Style:** SVGs leves em `<figure>` com `<figcaption>` e `<svg role="img" aria-labelledby="...">` (`<title>` + `<desc>`), usando exclusivamente a paleta do Manual da Marca e adaptando superfícies automaticamente ao modo escuro.

## Do's and Don'ts

### Do:
- **Do** usar `Poppins` (700 em títulos, 400 em textos) e medidas relativas (`rem`/`em`) respeitando a fonte do sistema operacional.
- **Do** usar a versão negativa branca (`#FFFFFF`) da logo e a paleta terciária pastel oficial (`#F687D4`, `#CAF8CE`, `#FFD9A7`, `#D0E4FF`, `#FFEC8C`) para textos e ícones sobre superfícies escuras.
- **Do** usar ícones SVG consistentes (`<MulteiIcon />`) e figuras acessíveis (`<figure>` + `<figcaption>` + `<title>`/`<desc>`).
- **Do** respeitar `prefers-color-scheme` como padrão quando não há preferência salva e `prefers-reduced-motion: reduce` em todas as animações.
- **Do** manter `WhatToReportContent.vue` e `TermsContent.vue` compatíveis tanto com suas páginas dedicadas quanto com os pop-ups do mapa.

### Don't:
- **Don't** usar texto com gradiente (`gradient-text`), halos difusos (`radial-spotlight-glow`), gradientes índigo-violeta fora do manual (`#1e1b4b → #3b0764`) ou fundos brancos fixos (`#ffffff` / `#f8fafc`) sem adaptação ao modo escuro.
- **Don't** usar emojis de sistema como sistema de ícones estruturais ou repetir dois emojis no mesmo card.
- **Don't** colocar rótulos eyebrow/kicker acima de títulos `<h1>`–`<h3>` ou bordas grossas unilaterais (`border-left: 5px` / `border-top: 6px`) em caixas arredondadas.
- **Don't** aninhar cartões dentro de cartões ou aninhar `<main>` dentro do `<main>` do layout global.
- **Don't** adicionar controles artificiais de `A+/A-` no mobile/PWA standalone onde a configuração de fonte do aparelho deve prevalecer.
