import fs from 'fs'
import path from 'path'

// Get posts slugs to feed to sitemap
const getPostRoutes = () => {
  try {
    const postsPath = path.resolve(process.cwd(), 'server/posts-data.json')
    if (fs.existsSync(postsPath)) {
      const posts = JSON.parse(fs.readFileSync(postsPath, 'utf-8'))
      const routes: string[] = []
      posts.forEach(post => {
        routes.push(`/blog/${post.slug}`)
        routes.push(`/en/blog/${post.slug}`)
        routes.push(`/es/blog/${post.slug}`)
      })
      return [
        '/blog', '/en/blog', '/es/blog',
        ...routes
      ]
    }
  } catch (e) {
  }
  return ['/blog', '/en/blog', '/es/blog']
}

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  
  css: [
    '~/assets/css/main.css'
  ],

  modules: [
    '@nuxtjs/i18n',
    '@vercel/analytics/nuxt',
    '@vercel/speed-insights/nuxt',
    '@nuxtjs/sitemap'
  ],

  site: {
    url: 'https://www.valepcd.com.br',
    name: 'Vale PCD'
  },

  sitemap: {
    urls: getPostRoutes,
    sitemaps: {
      pages: {
        includeAppSources: true,
        exclude: [
          '/blog', '/blog/**',
          '/en/blog', '/en/blog/**',
          '/es/blog', '/es/blog/**',
          '/multei/painel',
          '/en/multei/painel',
          '/es/multei/painel',
          '/multei/cancelar-aviso',
          '/en/multei/cancelar-aviso',
          '/es/multei/cancelar-aviso',
          '/multei/app',
          '/multei/app/**',
          '/en/multei/app',
          '/en/multei/app/**',
          '/es/multei/app',
          '/es/multei/app/**'
        ]
      },
      blog: {
        includeAppSources: true,
        include: [
          '/blog', '/blog/**',
          '/en/blog', '/en/blog/**',
          '/es/blog', '/es/blog/**'
        ]
      }
    }
  },

  i18n: {
    baseUrl: 'https://www.valepcd.com.br',
    locales: [
      { code: 'pt', language: 'pt-BR', name: 'Português', file: 'pt.json' },
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'es', language: 'es-ES', name: 'Español', file: 'es.json' }
    ],
    defaultLocale: 'pt',
    lazy: true,
    langDir: 'locales/',
    strategy: 'prefix_except_default',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_redirected',
      redirectOn: 'root'
    }
  },

  app: {
    head: {
      title: 'Vale PCD | Acessibilidade para Empresas e Comunidade',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Conheça o Vale PCD: O maior projeto do Brasil sobre visibilidade e acessibilidade para pessoas com deficiência da comunidade LGBTQI+.' },
        { name: 'google-adsense-account', content: 'ca-pub-6260779513509504' },
        
        // Open Graph / Facebook
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: 'Vale PCD | Acessibilidade para Empresas e Comunidade' },
        { property: 'og:description', content: 'Conheça o Vale PCD: O maior projeto do Brasil sobre visibilidade e acessibilidade para pessoas com deficiência da comunidade LGBTQI+.' },
        { property: 'og:url', content: 'https://www.valepcd.com.br' },
        { property: 'og:site_name', content: 'Vale PCD' },
        { property: 'og:image', content: 'https://www.valepcd.com.br/images/logo-vale-pcd-seo.webp' },

        // Twitter
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'Vale PCD | Acessibilidade para Empresas e Comunidade' },
        { name: 'twitter:description', content: 'Conheça o Vale PCD: O maior projeto do Brasil sobre visibilidade e acessibilidade para pessoas com deficiência da comunidade LGBTQI+.' },
        { name: 'twitter:image', content: 'https://www.valepcd.com.br/images/logo-vale-pcd-seo.webp' }
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        // Carrega a fonte sem bloquear o primeiro render: o navegador baixa como `print`
        // (mídia não aplicável, logo não bloqueia) e promove para `all` assim que chega.
        { rel: 'preload', as: 'style', href: 'https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,500;1,600;1,700;1,800&display=swap' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,500;1,600;1,700;1,800&display=swap',
          media: 'print',
          onload: "this.media='all';this.onload=null;"
        },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }
      ],
      noscript: [
        {
          tagPosition: 'head',
          innerHTML: '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,500;1,600;1,700;1,800&display=swap">'
        }
      ],
      script: [
        {
          tagPriority: 'critical',
          innerHTML: `
            window.dataLayer = window.dataLayer || [];
            window.gtag = window.gtag || function(){dataLayer.push(arguments);};
            
            // LGPD: medição e publicidade ficam negadas até a escolha "Aceitar todos" no aviso de cookies.
            // A escolha é única para o site inteiro e o Multei (cookie multei_consent = all | essentials).
            var siteConsent = null;
            try {
              var consentMatch = document.cookie && document.cookie.match(/(?:^|;\\s*)multei_consent=(all|essentials)(?:;|$)/);
              if (consentMatch) siteConsent = consentMatch[1];
              // O aceite antigo (cookie-consent-granted) não vale mais: a pessoa escolhe de novo.
            } catch (e) {}
            var grantInitial = siteConsent === 'all';

            window.gtag('consent', 'default', {
              'ad_storage': grantInitial ? 'granted' : 'denied',
              'ad_user_data': grantInitial ? 'granted' : 'denied',
              'ad_personalization': grantInitial ? 'granted' : 'denied',
              'analytics_storage': grantInitial ? 'granted' : 'denied'
            });
            if (grantInitial) {
              window.gtag('consent', 'update', {
                'ad_storage': 'granted',
                'ad_user_data': 'granted',
                'ad_personalization': 'granted',
                'analytics_storage': 'granted'
              });
            }
            
            window.gtag('js', new Date());
            window.gtag('config', 'G-4QRMKWNJ8S', { send_page_view: false });
          `
        },
        {
          src: 'https://www.googletagmanager.com/gtag/js?id=G-4QRMKWNJ8S',
          async: true
        }
        // O script `adsbygoogle.js` é injetado em `app/plugins/analytics.client.ts` logo após
        // `app:mounted` (fim da hidratação SSR do Vue), mantendo `<meta name="google-adsense-account">`
        // estático no `<head>`. Isso impede que o Auto Ads ou o Visualizador do AdSense modifiquem
        // `#__nuxt` durante a hidratação e dupliquem a página inteira no preview de áreas excluídas.
        // O @googlemaps/markerclusterer NÃO é carregado aqui de propósito.
        // Ele só é usado na página /multei e é carregado sob demanda por
        // `loadClustererScript()` em app/components/multei/MapDisplay.vue.
        // Mantê-lo aqui bloqueava o render de TODAS as páginas do site.
      ]
    }
  },
  runtimeConfig: {
    igUserId: process.env.NUXT_IG_USER_ID || process.env.IG_USER_ID || '',
    igAccessToken: process.env.NUXT_IG_ACCESS_TOKEN || process.env.IG_ACCESS_TOKEN || '',
    igGraphVersion: process.env.NUXT_IG_GRAPH_VERSION || 'v27.0',
    // Chave paga do Gemini: somente no servidor (/api/multei/ia e Instagram). Nunca em `public`.
    geminiServerApiKey: process.env.GEMINI_API_KEY || process.env.NUXT_PUBLIC_GEMINI_API_KEY || '',
    // "Me avise quando resolver" (somente servidor; segredos apenas via variáveis de ambiente da Vercel)
    multeiGoogleSaJson: process.env.MULTEI_GOOGLE_SA_JSON_B64 || '',
    multeiMailSender: process.env.MULTEI_MAIL_SENDER || 'multei@valepcd.com.br',
    multeiAvisosEncKey: process.env.MULTEI_AVISOS_ENC_KEY || '',
    multeiAvisosHmacKey: process.env.MULTEI_AVISOS_HMAC_KEY || '',
    turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY || '',
    public: {
      googleMapsApiKey: process.env.NUXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyBE9MtDA7cziFHANDknpjvgP5jkAvXyguU',
      appsScriptUrl: process.env.NUXT_PUBLIC_APPS_SCRIPT_URL || '',
      firebaseApiKey: process.env.NUXT_PUBLIC_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || '',
      firebaseAuthDomain: process.env.NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN || process.env.FIREBASE_AUTH_DOMAIN || '',
      firebaseProjectId: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || '',
      firebaseStorageBucket: process.env.NUXT_PUBLIC_FIREBASE_STORAGE_BUCKET || process.env.FIREBASE_STORAGE_BUCKET || '',
      firebaseMessagingSenderId: process.env.NUXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || process.env.FIREBASE_MESSAGING_SENDER_ID || '',
      firebaseAppId: process.env.NUXT_PUBLIC_FIREBASE_APP_ID || process.env.FIREBASE_APP_ID || '',
      adsenseClient: process.env.NUXT_PUBLIC_ADSENSE_CLIENT || 'ca-pub-6260779513509504',
      adsenseSuccessSlot: process.env.NUXT_PUBLIC_ADSENSE_SUCCESS_SLOT || '5711602967',
      gamRewardedReportUnit: process.env.NUXT_PUBLIC_GAM_REWARDED_REPORT_UNIT || '/23391888447/multei_report_rewarded',
      turnstileSiteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY || '',
      useFirebaseMock: process.env.NUXT_PUBLIC_USE_FIREBASE_MOCK || ''
    }
  }
})
