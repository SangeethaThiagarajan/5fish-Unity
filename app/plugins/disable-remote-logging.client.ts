/**
 * In SPA/mobile mode there is no Nuxt server, so the gap-logging module's
 * POST to /api/send-log-to-gcp will 404 in a loop.
 * This plugin intercepts fetch calls to that endpoint and no-ops them.
 */
export default defineNuxtPlugin({
  name: 'disable-remote-logging',
  enforce: 'pre',
  setup() {
    const originalFetch = globalThis.fetch
    globalThis.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (url.includes('/api/send-log-to-gcp')) {
        return Promise.resolve(new Response('{}', { status: 200 }))
      }
      return originalFetch.call(globalThis, input, init as any)
    }
  },
})
