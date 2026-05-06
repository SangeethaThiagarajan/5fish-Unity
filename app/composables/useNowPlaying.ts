import { ref, computed, watch } from 'vue'

interface NowPlayingTrack {
  id: string
  name: string
  track: number
  audioUrl: string
  thumbUrl?: string
}

interface NowPlayingProgram {
  id: string
  name: string
  langName?: string
  thumbUrl?: string
}

// Restore state from sessionStorage to survive full-page navigations (Capacitor SSG)
function loadPersistedState() {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem('nowPlaying')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const persisted = loadPersistedState()

const currentTrack = ref<NowPlayingTrack | null>(persisted?.track || null)
const currentProgram = ref<NowPlayingProgram | null>(persisted?.program || null)
const tracks = ref<NowPlayingTrack[]>(persisted?.tracks || [])
const isPlaying = ref(persisted?.playing || false)
let isTransitioning = false

function persistState() {
  if (typeof sessionStorage === 'undefined') return
  try {
    if (currentTrack.value && currentProgram.value) {
      sessionStorage.setItem(
        'nowPlaying',
        JSON.stringify({
          track: currentTrack.value,
          program: currentProgram.value,
          tracks: tracks.value,
          playing: isPlaying.value,
        }),
      )
    } else {
      sessionStorage.removeItem('nowPlaying')
    }
  } catch {}
}

let NativeAudioPlugin: any = null
let webAudio: HTMLAudioElement | null = null
let useWebFallback = false
const ASSET_ID = 'current-track'

const currentTrackIndex = computed(() =>
  currentTrack.value ? tracks.value.findIndex((t) => t.id === currentTrack.value!.id) : -1,
)
const hasNext = computed(() => currentTrackIndex.value >= 0 && currentTrackIndex.value < tracks.value.length - 1)
const hasPrevious = computed(() => currentTrackIndex.value > 0)

function initWebAudio() {
  if (webAudio) return
  webAudio = new Audio()
  webAudio.addEventListener('ended', () => {
    if (!isTransitioning) playNext()
  })
  webAudio.addEventListener('error', (e) => {
    console.error('Web audio error:', e)
  })
  useWebFallback = true

  // Set up MediaSession API for browser media controls
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', () => togglePlayPause())
    navigator.mediaSession.setActionHandler('pause', () => togglePlayPause())
    navigator.mediaSession.setActionHandler('nexttrack', () => playNext())
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrevious())
    navigator.mediaSession.setActionHandler('seekbackward', () => seekBack())
    navigator.mediaSession.setActionHandler('seekforward', () => seekForward())
  }
}

function updateMediaSession(track: NowPlayingTrack, program: NowPlayingProgram) {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.name,
    artist: program.langName || '',
    album: program.name || '',
    artwork:
      track.thumbUrl || program.thumbUrl
        ? [{ src: track.thumbUrl || program.thumbUrl || '', sizes: '256x256', type: 'image/jpeg' }]
        : [],
  })
}

async function initNativeAudio() {
  if (NativeAudioPlugin || useWebFallback) return
  try {
    const mod = await import('@capgo/native-audio')
    NativeAudioPlugin = mod.NativeAudio
    await NativeAudioPlugin.configure({ showNotification: true })

    NativeAudioPlugin.addListener('complete', (event: any) => {
      if (event.assetId === ASSET_ID && !isTransitioning) {
        playNext()
      }
    })

    NativeAudioPlugin.addListener('remoteCommand', (event: any) => {
      if (event.command === 'nextTrack') playNext()
      else if (event.command === 'previousTrack') playPrevious()
    })
  } catch (e) {
    console.warn('NativeAudio not available, using web audio fallback:', e)
    initWebAudio()
  }
}

async function resolvePlaybackUrl(
  track: NowPlayingTrack,
  program: NowPlayingProgram,
  resolveAudioUrl: (url: string) => string,
  getLocalUri?: ((programId: string, trackId: string) => Promise<string | null>) | null,
): Promise<{ url: string; isLocal: boolean }> {
  if (getLocalUri) {
    const localUri = await getLocalUri(program.id, track.id)
    if (localUri) return { url: localUri, isLocal: true }
  }
  return { url: resolveAudioUrl(track.audioUrl), isLocal: false }
}

async function playTrackWeb(track: NowPlayingTrack, program: NowPlayingProgram, url: string) {
  if (!webAudio) return
  webAudio.src = url
  webAudio.playbackRate = playbackSpeed.value
  try {
    await webAudio.play()
    isPlaying.value = true
    updateMediaSession(track, program)
  } catch (e) {
    console.error('Web audio playback error:', e)
  }
}

async function playTrack(
  track: NowPlayingTrack,
  program: NowPlayingProgram,
  allTracks: NowPlayingTrack[],
  resolveAudioUrl: (url: string) => string,
  getLocalUri?: (programId: string, trackId: string) => Promise<string | null>,
) {
  await initNativeAudio()

  isTransitioning = true
  currentTrack.value = track
  currentProgram.value = program
  tracks.value = allTracks
  _resolveAudioUrl = resolveAudioUrl
  _getLocalUri = getLocalUri || null

  const { url, isLocal } = await resolvePlaybackUrl(track, program, resolveAudioUrl, getLocalUri)

  // Web audio fallback path
  if (useWebFallback) {
    await playTrackWeb(track, program, url)
    isTransitioning = false
    return
  }

  // Native audio path
  if (!NativeAudioPlugin) {
    isTransitioning = false
    return
  }

  try {
    await NativeAudioPlugin.stop({ assetId: ASSET_ID })
  } catch {}
  try {
    await NativeAudioPlugin.unload({ assetId: ASSET_ID })
  } catch {}

  try {
    await NativeAudioPlugin.preload({
      assetId: ASSET_ID,
      assetPath: url,
      isUrl: true,
      volume: 1.0,
      notificationMetadata: {
        title: track.name,
        artist: program.langName || '',
        album: program.name || '',
      },
    })
    await NativeAudioPlugin.play({ assetId: ASSET_ID })
    isPlaying.value = true
  } catch (e) {
    console.error('Playback error:', e)
    if (isLocal) {
      const streamUrl = resolveAudioUrl(track.audioUrl)
      try {
        await NativeAudioPlugin.preload({
          assetId: ASSET_ID,
          assetPath: streamUrl,
          isUrl: true,
          volume: 1.0,
          notificationMetadata: {
            title: track.name,
            artist: program.langName || '',
            album: program.name || '',
          },
        })
        await NativeAudioPlugin.play({ assetId: ASSET_ID })
        isPlaying.value = true
      } catch (e2) {
        console.error('Streaming fallback also failed:', e2)
      }
    }
  } finally {
    isTransitioning = false
  }
}

// Stored resolvers for next/prev navigation
let _resolveAudioUrl: (url: string) => string = (u) => u
let _getLocalUri: ((programId: string, trackId: string) => Promise<string | null>) | null = null

async function togglePlayPause() {
  if (useWebFallback && webAudio) {
    if (isPlaying.value) {
      webAudio.pause()
      isPlaying.value = false
    } else {
      await webAudio.play()
      isPlaying.value = true
    }
    return
  }
  if (!NativeAudioPlugin) return
  if (isPlaying.value) {
    await NativeAudioPlugin.pause({ assetId: ASSET_ID })
    isPlaying.value = false
  } else {
    await NativeAudioPlugin.resume({ assetId: ASSET_ID })
    isPlaying.value = true
  }
}

async function stopPlayback() {
  isTransitioning = true
  isPlaying.value = false
  currentTrack.value = null
  currentProgram.value = null
  tracks.value = []
  if (useWebFallback && webAudio) {
    webAudio.pause()
    webAudio.src = ''
  } else if (NativeAudioPlugin) {
    try {
      await NativeAudioPlugin.stop({ assetId: ASSET_ID })
    } catch {}
    try {
      await NativeAudioPlugin.unload({ assetId: ASSET_ID })
    } catch {}
  }
  isTransitioning = false
}

function playNext() {
  if (!currentTrack.value || !currentProgram.value) return
  if (hasNext.value) {
    playTrack(
      tracks.value[currentTrackIndex.value + 1],
      currentProgram.value,
      tracks.value,
      _resolveAudioUrl,
      _getLocalUri || undefined,
    )
  } else {
    isPlaying.value = false
    currentTrack.value = null
  }
}

function playPrevious() {
  if (!currentTrack.value || !hasPrevious.value || !currentProgram.value) return
  playTrack(
    tracks.value[currentTrackIndex.value - 1],
    currentProgram.value,
    tracks.value,
    _resolveAudioUrl,
    _getLocalUri || undefined,
  )
}

async function seekBack() {
  if (!currentTrack.value) return
  if (useWebFallback && webAudio) {
    webAudio.currentTime = Math.max(0, webAudio.currentTime - 10)
    return
  }
  if (!NativeAudioPlugin) return
  const { currentTime } = await NativeAudioPlugin.getCurrentTime({ assetId: ASSET_ID })
  await NativeAudioPlugin.setCurrentTime({ assetId: ASSET_ID, time: Math.max(0, currentTime - 10) })
}

async function seekForward() {
  if (!currentTrack.value) return
  if (useWebFallback && webAudio) {
    webAudio.currentTime = webAudio.currentTime + 10
    return
  }
  if (!NativeAudioPlugin) return
  const { currentTime } = await NativeAudioPlugin.getCurrentTime({ assetId: ASSET_ID })
  await NativeAudioPlugin.setCurrentTime({ assetId: ASSET_ID, time: currentTime + 10 })
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const
const playbackSpeed = ref(1)

async function setPlaybackSpeed(speed: number) {
  playbackSpeed.value = speed
  if (useWebFallback && webAudio) {
    webAudio.playbackRate = speed
    return
  }
  if (!NativeAudioPlugin || !currentTrack.value) return
  try {
    await NativeAudioPlugin.setRate({ assetId: ASSET_ID, rate: speed })
  } catch (e) {
    console.warn('setRate not supported:', e)
  }
}

function cycleSpeed() {
  const idx = SPEED_OPTIONS.indexOf(playbackSpeed.value as any)
  const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]
  setPlaybackSpeed(next)
}

// Auto-persist state changes to sessionStorage
if (typeof window !== 'undefined') {
  watch([currentTrack, currentProgram, isPlaying], () => persistState(), { deep: true })
  // Auto-init NativeAudio if we restored a playing state
  if (persisted?.playing) {
    initNativeAudio().catch(() => {})
  }
}

export function useNowPlaying() {
  return {
    currentTrack,
    currentProgram,
    tracks,
    isPlaying,
    currentTrackIndex,
    hasNext,
    hasPrevious,
    playTrack,
    togglePlayPause,
    stopPlayback,
    playNext,
    playPrevious,
    seekBack,
    seekForward,
    initNativeAudio,
    playbackSpeed,
    setPlaybackSpeed,
    cycleSpeed,
  }
}
