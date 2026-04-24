let thumbMapping: Record<string, string> | null = null
let loaded = false

async function loadMapping() {
  if (loaded) return
  loaded = true
  try {
    const resp = await fetch('/thumbs/mapping.json')
    if (resp.ok) {
      thumbMapping = await resp.json()
    }
  } catch {
    // No mapping file — thumbnails will load from remote
  }
}

/**
 * Resolve a thumbUrl to a local bundled path if available,
 * otherwise return the original URL.
 */
export function useThumbUrl() {
  if (import.meta.client && !loaded) {
    loadMapping()
  }

  function resolve(thumbUrl: string | undefined): string | undefined {
    if (!thumbUrl) return undefined
    if (thumbMapping?.[thumbUrl]) return thumbMapping[thumbUrl]
    return thumbUrl
  }

  return { resolve }
}
