import { defineNuxtConfig } from 'nuxt/config'
import { md3 } from 'vuetify/blueprints'
import { gapListConfig } from './config/gapList.config'
import { gapSearchConfig } from './config/gapSearch.config'
import { vuetifyConfig } from './config/vuetify.config'

const isMobile = process.env.NUXT_MOBILE === 'true'

export default defineNuxtConfig({
  ssr: !isMobile,
  compatibilityDate: {
    default: '2026-01-22',
  },
  future: {
    compatibilityVersion: 4,
  },
  typescript: {
    strict: true,
    includeWorkspace: true,
  },
  extends: './gap',
  modules: [
    '@nuxt/devtools',
    '@nuxt/icon',
    '@nuxtjs/apollo',
    '@vueuse/nuxt',
    '@nuxtjs/i18n',
    '@vite-pwa/nuxt',
  ],
  app: {
    head: {
      title: '5fish',
      htmlAttrs: {
        lang: 'en',
      },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
        { name: 'apple-mobile-web-app-title', content: '5fish' },
        { name: 'theme-color', content: '#1565C0' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
      ],
    },
  },
  pwa: {
    disable: isMobile,
    registerType: 'autoUpdate',
    injectRegister: 'script-defer',
    strategies: 'generateSW',
    manifest: {
      name: '5fish',
      short_name: '5fish',
      description: 'Listen to the Gospel in your language',
      theme_color: '#1565C0',
      background_color: '#F8F9FF',
      display: 'standalone',
      orientation: 'any',
      categories: ['education', 'reference'],
      lang: 'en',
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,msp.gz}'],
      navigateFallbackDenylist: [/^\/api\//],
      cleanupOutdatedCaches: true,
      clientsClaim: true,
    },
    devOptions: {
      enabled: true,
      type: 'module',
    },
    client: {
      periodicSyncForUpdates: 3600,
      installPrompt: true,
    },
  },
  apollo: {
    clients: {
      default: {
        httpEndpoint: 'https://gql.globalrecordings.net/graphql?apiKey=428f309194064f82692a11e954cdb257',
      },
    },
  },
  gapAuth: {
    isEnabled: false,
  },
  gapLogging: {
    logName: '5fish-log',
  },
  gapSearch: gapSearchConfig,
  i18n: {
    baseUrl: 'https://fivefish.org',
    debug: false,
    lazy: !isMobile,
    strategy: 'no_prefix',
    defaultLocale: 'en',
    compilation: {
      strictMessage: false,
      escapeHtml: false,
    },
    locales: [
      { code: 'af', file: 'af.json' },
      { code: 'am', file: 'am.json' },
      { code: 'ar', file: 'ar.json', dir: 'rtl' },
      { code: 'az', file: 'az.json' },
      { code: 'be', file: 'be.json' },
      { code: 'bg', file: 'bg.json' },
      { code: 'bn', file: 'bn.json' },
      { code: 'ca', file: 'ca.json' },
      { code: 'cs', file: 'cs.json' },
      { code: 'da', file: 'da.json' },
      { code: 'de', file: 'de.json' },
      { code: 'el', file: 'el.json' },
      { code: 'en', file: 'en.json' },
      { code: 'es', file: 'es.json' },
      { code: 'et', file: 'et.json' },
      { code: 'eu', file: 'eu.json' },
      { code: 'fa', file: 'fa.json', dir: 'rtl' },
      { code: 'fi', file: 'fi.json' },
      { code: 'fr', file: 'fr.json' },
      { code: 'gl', file: 'gl.json' },
      { code: 'gu', file: 'gu.json' },
      { code: 'he', file: 'he.json', dir: 'rtl' },
      { code: 'hi', file: 'hi.json' },
      { code: 'hr', file: 'hr.json' },
      { code: 'hu', file: 'hu.json' },
      { code: 'hy', file: 'hy.json' },
      { code: 'id', file: 'id.json' },
      { code: 'is', file: 'is.json' },
      { code: 'it', file: 'it.json' },
      { code: 'ja', file: 'ja.json' },
      { code: 'jv', file: 'jv.json' },
      { code: 'ka', file: 'ka.json' },
      { code: 'kk', file: 'kk.json' },
      { code: 'km', file: 'km.json' },
      { code: 'kn', file: 'kn.json' },
      { code: 'ko', file: 'ko.json' },
      { code: 'ky', file: 'ky.json' },
      { code: 'lo', file: 'lo.json' },
      { code: 'lt', file: 'lt.json' },
      { code: 'mk', file: 'mk.json' },
      { code: 'ml', file: 'ml.json' },
      { code: 'mn', file: 'mn.json' },
      { code: 'mr', file: 'mr.json' },
      { code: 'ms', file: 'ms.json' },
      { code: 'my', file: 'my.json' },
      { code: 'ne', file: 'ne.json' },
      { code: 'nl', file: 'nl.json' },
      { code: 'no', file: 'no.json' },
      { code: 'pa', file: 'pa.json' },
      { code: 'pl', file: 'pl.json' },
      { code: 'pt', file: 'pt.json' },
      { code: 'ro', file: 'ro.json' },
      { code: 'ru', file: 'ru.json' },
      { code: 'si', file: 'si.json' },
      { code: 'sk', file: 'sk.json' },
      { code: 'sl', file: 'sl.json' },
      { code: 'sq', file: 'sq.json' },
      { code: 'sr', file: 'sr.json' },
      { code: 'sv', file: 'sv.json' },
      { code: 'sw', file: 'sw.json' },
      { code: 'ta', file: 'ta.json' },
      { code: 'te', file: 'te.json' },
      { code: 'th', file: 'th.json' },
      { code: 'tl', file: 'tl.json' },
      { code: 'tr', file: 'tr.json' },
      { code: 'uk', file: 'uk.json' },
      { code: 'ur', file: 'ur.json', dir: 'rtl' },
      { code: 'vi', file: 'vi.json' },
      { code: 'zh-Hans', file: 'zh-Hans.json' },
      { code: 'zh-Hant', file: 'zh-Hant.json' },
      { code: 'zu', file: 'zu.json' },
    ],
    inputLangDir: './locales/',
    langDir: './locales-gen',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_redirected',
      redirectOn: 'no-prefix',
      alwaysRedirect: true,
    },
  },
  icon: {
    provider: 'server',
    clientBundle: {
      scan: true,
      sizeLimitKb: 3268,
    },
  },
  runtimeConfig: {
    gapSearchDatasourcesBucket: 'grn-5fish-datasources',
    gcpProjectId: 'polar-pilot-148505',
    public: {
      apiBase: isMobile ? 'https://fivefish.org' : '',
      includeCookieConsent: false,
      gapListBlowupImagesOnHover: false,
      gapListConfig,
    },
  },
  vuetify: vuetifyConfig,
  vite: {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/vuetify')) return 'vuetify'
            if (id.includes('node_modules/@apollo') || id.includes('node_modules/graphql')) return 'apollo'
            if (id.includes('node_modules/vue-i18n') || id.includes('node_modules/@intlify')) return 'i18n'
            if (id.includes('node_modules/@orama')) return 'orama'
          },
        },
      },
    },
  },
  nitro: {
    externals: {
      inline: ['consola'],
    },
    prerender: {
      failOnError: false,
    },
  },
})
