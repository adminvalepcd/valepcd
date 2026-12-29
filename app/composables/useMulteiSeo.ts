/**
 * Tags de compartilhamento (Open Graph / X) das páginas públicas do Multei.
 * Sem isto, as páginas herdam as tags globais do Vale PcD (nuxt.config.ts) e o link
 * do Multei aparece no WhatsApp/redes com o card do Vale PcD.
 *
 * Arquivos de marca em public/images/multei/:
 * - og-multei.webp (1200x630, fundo branco) → imagem de compartilhamento
 * - logo-multei.webp (roxa, fundo branco) / logo-multei-dark.webp (branca, fundo preto)
 * - logo-multei-512.webp (quadrada, fundo branco) → dados estruturados
 */
const SITE_URL = 'https://www.valepcd.com.br';

export const MULTEI_TAGLINE = 'Por cidades mais acessíveis';
export const MULTEI_OG_IMAGE = `${SITE_URL}/images/multei/og-multei.webp`;
export const MULTEI_LOGO_SQUARE = `${SITE_URL}/images/multei/logo-multei-512.webp`;

export function useMulteiSeo(options: {
  /** Título no card de compartilhamento (pode ser diferente do <title>). */
  shareTitle: string;
  /** Descrição no card de compartilhamento. */
  shareDescription: string;
  /** URL absoluta opcional da imagem de compartilhamento (padrão: MULTEI_OG_IMAGE). */
  shareImage?: string;
  /** MIME type opcional da imagem de compartilhamento. */
  shareImageType?: 'image/jpeg' | 'image/gif' | 'image/png' | 'image/webp';
  /** Texto alternativo opcional da imagem de compartilhamento. */
  shareImageAlt?: string;
  /** Quando true, não injeta o manifesto e ícones padrão do Multei (usado por sub-apps como /multei/game). */
  disableDefaultPwa?: boolean;
}) {
  const route = useRoute();
  const url = computed(() => `${SITE_URL}${route.path === '/' ? '' : route.path}`);
  const shareImage = options.shareImage || MULTEI_OG_IMAGE;
  const shareImageType =
    options.shareImageType || (shareImage.endsWith('.png') ? 'image/png' : 'image/webp');
  const imageAlt =
    options.shareImageAlt ||
    `Logo do Multei: pino roxo com o símbolo de acessibilidade e a frase “${MULTEI_TAGLINE}”`;
  const isDefaultMulteiScope = computed(
    () =>
      !options.disableDefaultPwa &&
      /^\/(?:(?:en|es)\/)?multei(?:\/|$)/.test(route.path) &&
      !/^\/(?:(?:en|es)\/)?multei\/game(?:\/|$)/.test(route.path)
  );

  // Metadados de PWA (atalho na tela inicial em modo standalone) restritos às páginas do Multei.
  useHead(() => ({
    link: [
      ...(isDefaultMulteiScope.value
        ? [
            { key: 'multei-manifest', rel: 'manifest', href: '/manifest-multei.webmanifest' },
            {
              key: 'multei-apple-touch-icon',
              rel: 'apple-touch-icon',
              sizes: '180x180',
              href: '/icons/multei-icon-180.png?v=2'
            }
          ]
        : [])
    ],
    meta: [
      ...(isDefaultMulteiScope.value
        ? [
            { key: 'multei-theme-color', name: 'theme-color', content: '#86007D' },
            { key: 'multei-mobile-web-app-capable', name: 'mobile-web-app-capable', content: 'yes' },
            { key: 'multei-apple-mobile-web-app-capable', name: 'apple-mobile-web-app-capable', content: 'yes' },
            { key: 'multei-apple-mobile-web-app-status-bar-style', name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
            { key: 'multei-apple-mobile-web-app-title', name: 'apple-mobile-web-app-title', content: 'Multei' }
          ]
        : [])
    ]
  }));

  useSeoMeta({
    ogType: 'website',
    ogSiteName: 'Multei · Vale PcD',
    ogLocale: 'pt_BR',
    ogUrl: url,
    ogTitle: options.shareTitle,
    ogDescription: options.shareDescription,
    ogImage: shareImage,
    ogImageSecureUrl: shareImage,
    ogImageType: shareImageType as 'image/png' | 'image/jpeg' | 'image/gif',
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageAlt: imageAlt,
    twitterCard: 'summary_large_image',
    twitterTitle: options.shareTitle,
    twitterDescription: options.shareDescription,
    twitterImage: shareImage,
    twitterImageAlt: imageAlt
  });
}
