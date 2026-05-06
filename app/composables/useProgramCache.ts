import { ref } from 'vue'

interface CachedProgram {
  id: string
  name: string
  langName?: string
  progtime?: string
  description?: string
  thumbUrl?: string
  openUrl?: string
  progType?: string
  progTypeId?: number
  length?: number
  year?: string
  copyright?: string
  countries?: string[]
  tracks?: CachedTrack[]
  fetchedAt: number
}

interface CachedTrack {
  id: string
  name: string
  track: number
  audioUrl: string
  thumbUrl?: string
  tracktime?: string
  length?: number
  scriptNo?: string
}

const cache = ref<Record<string, CachedProgram>>({})
const CACHE_TTL = 1000 * 60 * 60 // 1 hour
let loaded = false

async function loadFromStorage() {
  if (loaded) return
  loaded = true
  try {
    const { Preferences } = await import('@capacitor/preferences')
    const result = await Preferences.get({ key: 'programCache' })
    if (result.value) {
      const data = JSON.parse(result.value)
      // Evict stale entries
      const now = Date.now()
      for (const [id, entry] of Object.entries(data)) {
        if ((entry as CachedProgram).fetchedAt > now - CACHE_TTL) {
          cache.value[id] = entry as CachedProgram
        }
      }
    }
  } catch {
    // Fallback to localStorage
    try {
      const raw = localStorage.getItem('programCache')
      if (raw) {
        const data = JSON.parse(raw)
        const now = Date.now()
        for (const [id, entry] of Object.entries(data)) {
          if ((entry as CachedProgram).fetchedAt > now - CACHE_TTL) {
            cache.value[id] = entry as CachedProgram
          }
        }
      }
    } catch {}
  }
}

async function saveToStorage() {
  const data = JSON.stringify(cache.value)
  try {
    const { Preferences } = await import('@capacitor/preferences')
    await Preferences.set({ key: 'programCache', value: data })
  } catch {
    try {
      localStorage.setItem('programCache', data)
    } catch {}
  }
}

export function useProgramCache() {
  function getCached(programId: string): CachedProgram | null {
    const entry = cache.value[programId]
    if (!entry) return null
    if (Date.now() - entry.fetchedAt > CACHE_TTL) return null
    return entry
  }

  function cacheProgram(program: Omit<CachedProgram, 'fetchedAt'>) {
    cache.value[program.id] = { ...program, fetchedAt: Date.now() }
  }

  function cacheTracks(programId: string, tracks: CachedTrack[]) {
    if (cache.value[programId]) {
      cache.value[programId].tracks = tracks
      cache.value[programId].fetchedAt = Date.now()
    }
  }

  async function prefetchPrograms(programIds: string[]) {
    await loadFromStorage()

    // Filter out already cached programs
    const uncachedIds = programIds.filter((id) => !getCached(id))
    if (uncachedIds.length === 0) return

    try {
      const { data } = await useAsyncQuery<{ programs: any[] }>(
        gql`
          query PrefetchPrograms($ids: [ID]) {
            programs(ids: $ids) {
              id
              name
              langName
              progtime
              description
              thumbUrl
              openUrl
              progType
              progTypeId
              length
              year
              copyright
              countries
            }
          }
        `,
        { ids: uncachedIds },
      )

      const programs = data.value?.programs || []
      for (const p of programs) {
        cacheProgram(p)
      }
      saveToStorage().catch(() => {})
    } catch (e) {
      console.warn('Program prefetch failed:', e)
    }
  }

  async function getProgram(programId: string): Promise<CachedProgram | null> {
    await loadFromStorage()

    const cached = getCached(programId)
    if (cached) return cached

    try {
      const { data } = await useAsyncQuery<{ programs: any[] }>(
        gql`
          query GetProgram($ids: [ID]) {
            programs(ids: $ids) {
              id
              name
              langName
              progtime
              description
              thumbUrl
              openUrl
              progType
              progTypeId
              length
              year
              copyright
              countries
            }
          }
        `,
        { ids: [programId] },
      )

      const program = data.value?.programs?.[0]
      if (program) {
        cacheProgram(program)
        saveToStorage().catch(() => {})
        return { ...program, fetchedAt: Date.now() }
      }
    } catch {}
    return null
  }

  async function getTracks(programId: string, progSetId: number): Promise<CachedTrack[]> {
    const cached = getCached(programId)
    if (cached?.tracks) return cached.tracks

    try {
      const { data } = await useAsyncQuery<{ programTracks: any[] }>(
        gql`
          query GetTracks($progSetId: Int!) {
            programTracks(filter: { progSetId: { eq: $progSetId } }) {
              id
              name
              track
              audioUrl
              thumbUrl
              tracktime
              length
              scriptNo
            }
          }
        `,
        { progSetId },
      )

      const tracks = [...(data.value?.programTracks || [])].sort((a: any, b: any) => a.track - b.track)

      if (tracks.length > 0) {
        cacheTracks(programId, tracks)
        saveToStorage().catch(() => {})
      }
      return tracks
    } catch {
      return []
    }
  }

  return {
    getCached,
    cacheProgram,
    cacheTracks,
    prefetchPrograms,
    getProgram,
    getTracks,
    loadFromStorage,
  }
}
