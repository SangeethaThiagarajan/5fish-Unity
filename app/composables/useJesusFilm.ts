// Calls go through the Nitro proxy at server/api/arclight/[...path].get.ts
// to avoid browser CORS — Arclight's preflight does not include
// Access-Control-Allow-Origin, which blocks direct fetches.
const ARCLIGHT_API = '/api/arclight'

interface JFVideo {
  mediaComponentId: string
  title: string
  shortDescription: string
  longDescription: string
  imageUrls: { mobileCinematicHigh?: string; thumbnail?: string }
  lengthInMilliseconds: number
  subType: string
}

interface JFSubtitle {
  languageId: number
  languageName: string
  languageTag: string
  url: string
}

interface JFStreamingUrls {
  hls: string | null
  mp4: Array<{ url: string; bitrate: number; container: string }>
  shareUrl: string | null
  subtitles: JFSubtitle[]
}

async function fetchArclight(path: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params)
  const qs = query.toString()
  const url = `${ARCLIGHT_API}/${path}${qs ? `?${qs}` : ''}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Arclight API error: ${res.status}`)
  return res.json()
}

export function useJesusFilm() {
  /**
   * Look up the Arclight language ID for an ISO 639-3 code.
   * Falls back to language ID 529 (English) if not found.
   */
  async function getLanguageId(iso3: string): Promise<number> {
    try {
      const data = await fetchArclight('media-languages', { iso3 })
      const langs = data?._embedded?.mediaLanguages
      if (langs?.length > 0) {
        // Prefer the one with most content (highest counts)
        return langs[0].languageId
      }
    } catch (e) {
      console.warn('Arclight language lookup failed:', e)
    }
    return 529 // English fallback
  }

  /**
   * Get all feature films available for an Arclight language ID.
   */
  async function getVideos(languageId: number): Promise<JFVideo[]> {
    const data = await fetchArclight('media-components', {
      languageIds: String(languageId),
      limit: '50',
      subTypes: 'featureFilm',
    })
    const components = data?._embedded?.mediaComponents || []
    return components.map((mc: any) => ({
      mediaComponentId: mc.mediaComponentId,
      title: mc.title || mc.mediaComponentId,
      shortDescription: mc.shortDescription || '',
      longDescription: mc.longDescription || '',
      imageUrls: mc.imageUrls || {},
      lengthInMilliseconds: mc.lengthInMilliseconds || 0,
      subType: mc.subType || '',
    }))
  }

  /**
   * Get streaming URLs for a specific video in a specific language.
   */
  async function getStreamingUrls(mediaComponentId: string, languageId: number): Promise<JFStreamingUrls> {
    const data = await fetchArclight(`media-components/${mediaComponentId}/languages/${languageId}`, {
      platform: 'android',
    })

    const hls = data?.streamingUrls?.hls?.[0]?.url || null
    const mp4 = (data?.streamingUrls?.http || []).map((h: any) => ({
      url: h.url,
      bitrate: h.videoBitrate || 0,
      container: h.videoContainer || 'MP4',
    }))

    const subtitles: JFSubtitle[] = (data?.subtitleUrls?.vtt || []).map((s: any) => ({
      languageId: s.languageId,
      languageName: s.languageName,
      languageTag: s.languageTag,
      url: s.url,
    }))

    return {
      hls,
      mp4,
      shareUrl: data?.shareUrl || null,
      subtitles,
    }
  }

  /**
   * High-level: get a playable video URL for a media component in a language.
   * Prefers HLS for adaptive streaming, falls back to highest-quality MP4.
   */
  async function getVideoUrl(mediaComponentId: string, languageId: number): Promise<string | null> {
    const urls = await getStreamingUrls(mediaComponentId, languageId)
    if (urls.hls) return urls.hls
    if (urls.mp4.length > 0) {
      // Pick highest bitrate MP4
      const sorted = [...urls.mp4].sort((a, b) => b.bitrate - a.bitrate)
      return sorted[0].url
    }
    return null
  }

  return {
    getLanguageId,
    getVideos,
    getStreamingUrls,
    getVideoUrl,
  }
}
