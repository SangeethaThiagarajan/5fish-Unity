export default defineNuxtPlugin(async () => {
  const router = useRouter()

  // Use Capacitor Preferences for route persistence (localStorage is unreliable on iOS —
  // it can be cleared when the WebView process is killed by the OS)
  let Preferences: any = null
  try {
    const mod = await import('@capacitor/preferences')
    Preferences = mod.Preferences
  } catch {
    // Not available (web fallback)
  }

  async function saveRoute(route: string) {
    if (Preferences) {
      await Preferences.set({ key: '5fish_last_route', value: route })
    } else {
      try {
        localStorage.setItem('5fish_last_route', route)
      } catch {}
    }
  }

  async function loadRoute(): Promise<string | null> {
    if (Preferences) {
      const result = await Preferences.get({ key: '5fish_last_route' })
      return result.value || null
    }
    try {
      return localStorage.getItem('5fish_last_route')
    } catch {
      return null
    }
  }

  function handleUrl(url: string) {
    try {
      const parsed = new URL(url)

      // Custom scheme: fivefish://deeplink/COMMAND/PARAM (also accept legacy 5fish://)
      if (parsed.protocol === 'fivefish:' || parsed.protocol === '5fish:') {
        const parts = parsed.pathname.replace(/^\/+/, '').split('/')
        // deeplink/COMMAND/PARAM or just COMMAND/PARAM
        const command = parts[0] === 'deeplink' ? parts[1] : parts[0]
        const param = parts[0] === 'deeplink' ? parts[2] : parts[1]

        switch (command?.toUpperCase()) {
          case 'LANGUAGE':
            if (param) router.push(`/language/${param}`)
            return true
          case 'LOCATION':
            if (param) router.push(`/location/${param}`)
            return true
          case 'PROGRAM':
            if (param) router.push(`/program/${param}`)
            return true
          case 'SEARCH':
            router.push('/')
            return true
        }
      }

      // HTTP URLs: https://fivefish.org/...
      if (parsed.hostname?.includes('fivefish') || parsed.hostname?.includes('5fish')) {
        const path = parsed.pathname
        // /language/123 or /en/language/123
        const langMatch = path.match(/\/language\/(\d+)/)
        if (langMatch) {
          router.push(`/language/${langMatch[1]}`)
          return true
        }
        // /program/123
        const progMatch = path.match(/\/program\/(\d+)/)
        if (progMatch) {
          router.push(`/program/${progMatch[1]}`)
          return true
        }
        // /location/123
        const locMatch = path.match(/\/location\/(\d+)/)
        if (locMatch) {
          router.push(`/location/${locMatch[1]}`)
          return true
        }
      }
    } catch {
      // Invalid URL
    }
    return false
  }

  // Persist current route so it can be restored after app resume/relaunch
  router.afterEach((to) => {
    saveRoute(to.fullPath).catch(() => {})
  })

  try {
    const { App } = await import('@capacitor/app')

    // Handle URL opened while app is running
    App.addListener('appUrlOpen', (event) => {
      handleUrl(event.url)
    })

    // Restore route and reconcile downloads when app resumes from background
    App.addListener('appStateChange', async (state) => {
      if (state.isActive) {
        // Reconcile download states with filesystem (tracks may have completed in background)
        try {
          const { reconcileOnResume } = useTrackDownload()
          reconcileOnResume().catch((e) => console.warn('[deep-links] reconcile failed:', e))
        } catch (e) {
          console.warn('[deep-links] reconcile error:', e)
        }

        try {
          const savedRoute = await loadRoute()
          const currentRoute = router.currentRoute.value.fullPath
          if (savedRoute && savedRoute !== '/' && currentRoute === '/') {
            router.replace(savedRoute)
          }
        } catch {
          // Route restore failed
        }
      }
    })

    // Check if app was launched with a URL (deep link takes priority)
    const launchUrl = await App.getLaunchUrl()
    if (launchUrl?.url) {
      if (handleUrl(launchUrl.url)) return // deep link handled, skip route restore
    }

    // On fresh load, reconcile downloads (tracks may have completed while WebView was dead)
    try {
      const { reconcileOnResume } = useTrackDownload()
      reconcileOnResume().catch((e) => console.warn('[deep-links] fresh reconcile failed:', e))
    } catch {}

    // On fresh load (WebView was killed/recreated), restore the last route.
    // We use a one-time route middleware so the redirect happens at the right
    // point in Nuxt's navigation lifecycle (after the initial route resolves).
    // Using router.replace() in the plugin body gets clobbered by Nuxt's own
    // initial navigation.
    const savedRoute = await loadRoute()
    if (savedRoute && savedRoute !== '/') {
      let restored = false
      addRouteMiddleware(
        'restore-route',
        (to) => {
          if (restored) return
          restored = true
          if (to.fullPath === '/' || to.fullPath === '/index.html') {
            return navigateTo(savedRoute, { replace: true })
          }
        },
        { global: true },
      )
    }
  } catch {
    // Capacitor App plugin not available (web)
  }
})
