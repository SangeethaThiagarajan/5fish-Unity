/**
 * Mobile SPA fetch proxy:
 * 1. Silences /api/send-log-to-gcp requests (no server to receive them)
 * 2. Proxies /api/* requests to the production server (search indexes, etc.)
 */
export default defineNuxtPlugin({
  name: 'mobile-fetch-proxy',
  enforce: 'pre',
  setup() {
    const {
      public: { apiBase },
    } = useRuntimeConfig()
    if (!apiBase) return // Only active when apiBase is set (mobile)

    const originalFetch = globalThis.fetch
    globalThis.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url

      // Silence logging flood
      if (url.includes('/api/send-log-to-gcp')) {
        return Promise.resolve(new Response('{}', { status: 200 }))
      }

      // Proxy local /api/* calls to the production server
      if (url.startsWith('/api/') || url.includes('localhost/api/')) {
        const path = url.startsWith('/api/') ? url : new URL(url).pathname
        const proxiedUrl = `${apiBase}${path}`
        return originalFetch.call(globalThis, proxiedUrl, init as any)
      }

      return originalFetch.call(globalThis, input, init as any)
    }
  },
})
