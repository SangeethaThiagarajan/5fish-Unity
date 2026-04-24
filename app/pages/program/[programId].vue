<template>
  <div class="mx-auto" style="max-width: 900px">
    <v-btn
      variant="text"
      prepend-icon="mdi-arrow-left"
      @click="router.back()"
      class="mb-2 ml-2 mt-2"
    >
      {{ $t('back') }}
    </v-btn>

    <template v-if="isOffline && !programData">
      <v-alert type="warning" variant="tonal" class="ma-4">
        {{ $t('offline_mode') }}
      </v-alert>
    </template>

    <template v-else-if="loading">
      <v-progress-linear indeterminate color="primary" class="mb-4" />
    </template>

    <template v-else-if="loadError">
      <v-alert type="error" variant="tonal" class="ma-4">
        Failed to load program. Please check your connection and try again.
      </v-alert>
      <div class="text-center">
        <v-btn variant="text" @click="$router.back()">Go back</v-btn>
      </div>
    </template>

    <template v-else-if="programData">
      <!-- Program Header -->
      <div class="d-flex flex-column align-center pa-4">
        <img
          v-if="programData.thumbUrl"
          :src="resolveImageUrl(programData.thumbUrl)"
          width="200"
          height="133"
          class="rounded-lg mb-4"
          style="object-fit: cover"
        />

        <v-chip v-if="programData.progType" size="small" variant="tonal" class="mb-2">
          {{ programData.progType }}
        </v-chip>

        <h1 class="text-h5 text-center">{{ programData.name }}</h1>
        <div v-if="programData.langName" class="text-subtitle-1 text-medium-emphasis">
          {{ programData.langName }}
        </div>

        <!-- Play All + Download All + Info Row (audio programs) -->
        <div v-if="localTracks.length > 0" class="d-flex align-center ga-4 mt-3">
          <v-btn
            icon
            size="x-large"
            color="primary"
            @click="onPlayTrack(localTracks[0])"
          >
            <v-icon size="36">mdi-play</v-icon>
          </v-btn>
          <v-btn
            icon
            size="large"
            :color="allDownloaded ? 'success' : 'default'"
            :loading="isDownloadingAll"
            @click="onDownloadClick"
            :aria-label="allDownloaded ? 'Downloaded (tap to remove)' : 'Download All'"
          >
            <v-icon>{{ allDownloaded ? 'mdi-check-circle' : 'mdi-download' }}</v-icon>
          </v-btn>
          <v-dialog v-model="showRemoveDialog" max-width="400">
            <v-card>
              <v-card-title>Remove download?</v-card-title>
              <v-card-text>
                This will delete the downloaded files for "{{ programData?.name }}". You can download again later.
              </v-card-text>
              <v-card-actions>
                <v-spacer />
                <v-btn variant="text" @click="showRemoveDialog = false">Cancel</v-btn>
                <v-btn color="error" variant="tonal" @click="onRemoveDownload">Remove</v-btn>
              </v-card-actions>
            </v-card>
          </v-dialog>
          <v-menu>
            <template #activator="{ props }">
              <v-btn icon size="large" v-bind="props">
                <v-icon>mdi-share-variant</v-icon>
              </v-btn>
            </template>
            <v-list density="compact">
              <v-list-item prepend-icon="mdi-share-variant" title="Share link" @click="shareProgram" />
              <v-list-item prepend-icon="mdi-qrcode" title="Show QR code" @click="showQrDialog = true" />
            </v-list>
          </v-menu>
          <div class="text-body-2 text-medium-emphasis">
            <div>{{ localTracks.length }} {{ localTracks.length === 1 ? 'track' : 'tracks' }}</div>
            <div v-if="programData.progtime">{{ programData.progtime?.trim() }}</div>
          </div>
        </div>

        <!-- Video program actions -->
        <div v-else-if="videoUrl" class="d-flex align-center ga-4 mt-3">
          <v-btn
            prepend-icon="mdi-video"
            color="primary"
            variant="tonal"
            @click="scrollToVideo"
          >
            Watch Video
          </v-btn>
          <v-menu>
            <template #activator="{ props }">
              <v-btn icon size="large" v-bind="props">
                <v-icon>mdi-share-variant</v-icon>
              </v-btn>
            </template>
            <v-list density="compact">
              <v-list-item prepend-icon="mdi-share-variant" title="Share link" @click="shareProgram" />
              <v-list-item prepend-icon="mdi-qrcode" title="Show QR code" @click="showQrDialog = true" />
            </v-list>
          </v-menu>
          <div class="text-body-2 text-medium-emphasis">
            <v-icon size="16" class="mr-1">mdi-movie-open</v-icon>
            {{ programData.progtime?.trim() || 'Video' }}
          </div>
        </div>

        <div v-if="programData.description" class="text-body-2 text-medium-emphasis mt-3 text-center" style="max-width: 600px">
          <template v-if="descriptionExpanded || programData.description.length <= 120">
            {{ programData.description }}
            <a v-if="programData.description.length > 120" class="text-primary text-decoration-none cursor-pointer" @click.prevent="descriptionExpanded = false">Show less</a>
          </template>
          <template v-else>
            {{ programData.description.slice(0, 120) }}...
            <a class="text-primary text-decoration-none cursor-pointer" @click.prevent="descriptionExpanded = true">Read more</a>
          </template>
        </div>
      </div>

      <v-divider />

      <!-- Video Player (for video programs with no audio tracks) -->
      <div v-if="videoUrl && localTracks.length === 0" class="pa-4">
        <video
          ref="videoPlayer"
          :src="videoUrl"
          :poster="resolveImageUrl(programData.thumbUrl)"
          controls
          playsinline
          preload="metadata"
          style="width: 100%; max-height: 60vh; border-radius: 12px; background: #000"
        />
      </div>

      <!-- Now Playing Bar (only on this program's tracks) -->
      <v-card v-if="isThisProgramPlaying && currentTrack" class="mx-4 mt-4 mb-2" color="primaryContainer" rounded="xl">
        <img
          v-if="currentTrackThumb"
          :src="currentTrackThumb"
          style="width: 100%; height: 200px; object-fit: cover"
          class="rounded-t-xl"
        />
        <div class="d-flex align-center pa-3">
          <div class="flex-grow-1 ml-2">
            <div class="text-body-1 font-weight-medium">{{ currentTrack.name }}</div>
            <div class="text-caption text-medium-emphasis">Track {{ currentTrack.track }}</div>
          </div>
        </div>
        <div class="d-flex justify-center align-center pb-3">
          <v-btn icon variant="text" :disabled="!hasPrevious" @click="playPrevious" size="small">
            <v-icon>mdi-skip-previous</v-icon>
          </v-btn>
          <v-btn icon variant="text" @click="seekBack" size="small">
            <v-icon>mdi-rewind-10</v-icon>
          </v-btn>
          <v-btn icon @click="togglePlayPause" size="large" color="primary">
            <v-icon size="32">{{ isPlaying ? 'mdi-pause' : 'mdi-play' }}</v-icon>
          </v-btn>
          <v-btn icon variant="text" @click="seekForward" size="small">
            <v-icon>mdi-fast-forward-10</v-icon>
          </v-btn>
          <v-btn icon variant="text" :disabled="!hasNext" @click="playNext" size="small">
            <v-icon>mdi-skip-next</v-icon>
          </v-btn>
          <v-btn variant="text" size="x-small" class="ml-1" @click.stop="cycleSpeed" style="min-width: 40px">
            <span class="text-caption font-weight-bold">{{ playbackSpeed === 1 ? '1x' : playbackSpeed + 'x' }}</span>
          </v-btn>
          <v-btn icon variant="text" @click="stopPlayback" size="x-small" class="ml-1">
            <v-icon size="20">mdi-stop</v-icon>
          </v-btn>
        </div>
      </v-card>

      <!-- Track List -->
      <v-list class="pa-2" bg-color="transparent">
        <v-card
          v-for="track in localTracks"
          :key="track.id"
          class="mb-2 mx-2"
          :color="currentTrack?.id === track.id ? 'primaryContainer' : 'surface'"
          rounded="lg"
          @click="onPlayTrack(track)"
        >
          <div class="d-flex align-center pa-3">
            <!-- Play Status Icon -->
            <div class="mr-3 flex-shrink-0" style="width: 40px; height: 40px">
              <v-avatar size="40" rounded>
                <v-icon v-if="currentTrack?.id === track.id && isPlaying" color="primary">mdi-volume-high</v-icon>
                <v-icon v-else>mdi-play-circle-outline</v-icon>
              </v-avatar>
            </div>
            <div class="flex-grow-1 overflow-hidden">
              <div class="text-body-2 font-weight-medium text-truncate">{{ track.name }}</div>
              <div class="text-caption text-medium-emphasis">
                {{ track.tracktime?.trim() || `Track ${track.track}` }}
              </div>
            </div>
            <!-- Script button -->
            <v-btn
              v-if="track.scriptNo"
              variant="text"
              size="small"
              density="compact"
              @click.stop="openScript(track)"
            >
              <v-icon size="18" class="mr-1">mdi-script-text</v-icon>
              <span class="text-caption">Script</span>
            </v-btn>
            <!-- Download button -->
            <div class="position-relative flex-shrink-0" style="width: 36px; height: 36px">
              <v-progress-circular
                v-if="getState(track.id).status === 'downloading'"
                :model-value="getState(track.id).progress"
                size="36"
                width="3"
                color="primary"
                class="position-absolute"
              />
              <v-btn
                icon
                variant="text"
                size="small"
                @click.stop="onDownloadTrack(track)"
                :disabled="getState(track.id).status === 'downloading'"
              >
                <v-icon v-if="getState(track.id).status === 'complete'" color="success" size="20">mdi-check-circle</v-icon>
                <v-icon v-else-if="getState(track.id).status === 'downloading'" size="20">mdi-loading mdi-spin</v-icon>
                <v-icon v-else size="20">mdi-download</v-icon>
              </v-btn>
            </div>
          </div>
        </v-card>
      </v-list>
    </template>

    <!-- QR Code Dialog -->
    <v-dialog v-model="showQrDialog" max-width="320">
      <v-card class="text-center pa-6">
        <div class="text-h6 mb-2">{{ programData?.name }}</div>
        <div class="text-caption text-medium-emphasis mb-4">Scan to listen on 5fish</div>
        <canvas ref="qrCanvas" style="width: 200px; height: 200px; margin: 0 auto" />
        <div class="text-caption text-medium-emphasis mt-3">fivefish.org/program/{{ programId }}</div>
        <v-btn variant="tonal" class="mt-4" @click="shareProgram">
          Share link
        </v-btn>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const programId = route.params.programId as string
const { isOffline } = useOffline()
const { recordRecentlyPlayed, markProgramDownloaded, addProgramToLibrary, removeProgramFromLibrary, recentlyPlayed, init: initLibrary } = useLibrary()
const { resolve: resolveThumb } = useThumbUrl()
const { getState, downloadTrack: dlTrack, downloadAllTracks, checkDownloadedTracks, getLocalUri, saveDownloadInfo, deleteProgramDownload } = useTrackDownload()
const {
  currentTrack, currentProgram, isPlaying, hasNext, hasPrevious,
  playTrack, togglePlayPause, stopPlayback, playNext, playPrevious,
  seekBack, seekForward, initNativeAudio, playbackSpeed, cycleSpeed,
} = useNowPlaying()
const { getProgram: getCachedProgram, getTracks: getCachedTracks, cacheProgram, cacheTracks } = useProgramCache()

const AUDIO_BASE = 'https://fivefish.org'

interface ProgramTrack {
  id: string
  name: string
  track: number
  audioUrl: string
  thumbUrl?: string
  tracktime?: string
  length?: number
  scriptNo?: string
}

const loading = ref(true)
const loadError = ref(false)
const programData = ref<any>(null)
const localTracks = ref<ProgramTrack[]>([])
const videoUrl = ref<string | null>(null)
const isDownloadingAll = ref(false)
const showRemoveDialog = ref(false)
const descriptionExpanded = ref(false)
const showQrDialog = ref(false)
const qrCanvas = ref<HTMLCanvasElement | null>(null)
const videoPlayer = ref<HTMLVideoElement | null>(null)

function scrollToVideo() {
  if (videoPlayer.value) {
    videoPlayer.value.scrollIntoView({ behavior: 'smooth', block: 'center' })
    videoPlayer.value.play()
  }
}

watch(showQrDialog, async (show) => {
  if (show) {
    await nextTick()
    try {
      const QRCode = await import('qrcode')
      if (qrCanvas.value) {
        QRCode.toCanvas(qrCanvas.value, `https://fivefish.org/program/${programId}`, {
          width: 200,
          margin: 1,
          color: { dark: '#000000', light: '#ffffff' },
        })
      }
    } catch (e) {
      console.warn('QR code generation failed:', e)
    }
  }
})

const isThisProgramPlaying = computed(() => currentProgram.value?.id === programId)

const allDownloaded = computed(() =>
  localTracks.value.length > 0 && localTracks.value.every(t => getState(t.id).status === 'complete'),
)

function resolveImageUrl(url: string | undefined): string | undefined {
  if (!url) return undefined
  const local = resolveThumb(url)
  if (local && local !== url) return local
  if (!url.startsWith('http') && !url.startsWith('/')) {
    return gapUrl(url).value || undefined
  }
  return url
}

const currentTrackThumb = computed(() => resolveImageUrl(currentTrack.value?.thumbUrl))

function resolveAudioUrl(audioUrl: string): string {
  if (audioUrl.startsWith('http')) return audioUrl
  return gapUrl(audioUrl).value || `${AUDIO_BASE}/${audioUrl}`
}

const MEDIA_BASE = 'https://media.globalrecordings.net/'

function resolveVideoUrl(url: string): string {
  if (url.startsWith('http')) return url
  // videoUrl from GraphQL starts with "m/" which maps to media.globalrecordings.net
  if (url.startsWith('m/')) return MEDIA_BASE + url.substring(2)
  return `${MEDIA_BASE}${url}`
}

function getProgSetId(openUrl: string): number | null {
  const match = openUrl?.match(/gp\/(\d+)/)
  return match ? Number(match[1]) : null
}

async function onPlayTrack(track: ProgramTrack) {
  if (!programData.value) return

  const program = {
    id: programId,
    name: programData.value.name,
    langName: programData.value.langName,
    thumbUrl: resolveImageUrl(programData.value.thumbUrl) || programData.value.thumbUrl,
  }

  // Record in library — add to language group so library view groups correctly
  const langId = programData.value.langNo || ''
  const langName = programData.value.langName || ''
  recordRecentlyPlayed(program).catch(() => {})
  if (langId) {
    addProgramToLibrary(langId, langName, program).catch(() => {})
  }

  await playTrack(
    track,
    program,
    localTracks.value,
    resolveAudioUrl,
    getLocalUri,
  )
}

async function onDownloadTrack(track: ProgramTrack) {
  const state = getState(track.id)
  if (state.status === 'complete' || state.status === 'downloading') return
  const url = resolveAudioUrl(track.audioUrl)
  await dlTrack(programId, track.id, url)

  // Mark as partially downloaded in library
  if (programData.value) {
    addProgramToLibrary(
      programData.value.langNo || programId,
      programData.value.langName || '',
      {
        id: programId,
        name: programData.value.name,
        langName: programData.value.langName,
        thumbUrl: programData.value.thumbUrl,
        downloaded: true,
      },
    ).catch(() => {})
  }
}

function onDownloadClick() {
  if (allDownloaded.value) {
    showRemoveDialog.value = true
  } else {
    onDownloadAll()
  }
}

async function onRemoveDownload() {
  showRemoveDialog.value = false
  const trackIds = localTracks.value.map(t => t.id)
  await deleteProgramDownload(programId, trackIds)
  if (programData.value) {
    await removeProgramFromLibrary(
      programData.value.langNo || programId,
      programId,
    ).catch(() => {})
  }
}

async function onDownloadAll() {
  console.log('[DL] onDownloadAll called, isDownloadingAll:', isDownloadingAll.value, 'allDownloaded:', allDownloaded.value, 'tracks:', localTracks.value.length)
  if (isDownloadingAll.value || allDownloaded.value) return
  isDownloadingAll.value = true

  // Save manifest BEFORE starting downloads so background completions can be recovered
  if (programData.value) {
    await saveDownloadInfo(
      programId,
      {
        name: programData.value.name,
        langName: programData.value.langName,
        langNo: programData.value.langNo,
        thumbUrl: programData.value.thumbUrl,
      },
      localTracks.value.map(t => t.id),
    )
  }

  await downloadAllTracks(
    programId,
    localTracks.value.map(t => ({ id: t.id, audioUrl: t.audioUrl, name: t.name })),
    resolveAudioUrl,
  )
  isDownloadingAll.value = false
  if (programData.value) {
    markProgramDownloaded(
      programData.value.langNo || programId,
      programData.value.langName || '',
      {
        id: programId,
        name: programData.value.name,
        langName: programData.value.langName,
        thumbUrl: programData.value.thumbUrl,
        downloaded: true,
      },
    ).catch(() => {})
  }
}

/** If all tracks are downloaded on disk, sync that to the library (handles background-download completion) */
function syncLibraryIfAllDownloaded() {
  if (!programData.value || localTracks.value.length === 0) return
  if (!allDownloaded.value) return
  markProgramDownloaded(
    programData.value.langNo || programId,
    programData.value.langName || '',
    {
      id: programId,
      name: programData.value.name,
      langName: programData.value.langName,
      thumbUrl: programData.value.thumbUrl,
      downloaded: true,
    },
  ).catch(() => {})
}

function openScript(track: ProgramTrack) {
  router.push({
    path: `/script/${programId}`,
    query: { track: String(track.track), scriptNo: track.scriptNo },
  })
}

async function shareProgram() {
  const url = `https://fivefish.org/program/${programId}`
  const title = programData.value?.name || '5fish program'
  try {
    const { Share } = await import('@capacitor/share')
    await Share.share({
      title,
      text: `Listen to "${title}" on 5fish`,
      url,
      dialogTitle: 'Share program',
    })
  } catch {
    try {
      await navigator.clipboard.writeText(url)
    } catch {}
  }
}

onMounted(async () => {
  await initLibrary()
  await initNativeAudio()

  // Try cache first for instant display
  const cached = await getCachedProgram(programId)
  if (cached) {
    programData.value = cached
    loading.value = false

    // Load cached tracks if available
    const progSetId = getProgSetId(cached.openUrl || '')
    if (progSetId && cached.tracks) {
      localTracks.value = cached.tracks
      await checkDownloadedTracks(programId, localTracks.value.map(t => t.id))
      syncLibraryIfAllDownloaded()
    }
  }

  if (isOffline.value) {
    if (!programData.value) {
      const recent = recentlyPlayed.value.find((p: any) => p.id === programId)
      if (recent) {
        programData.value = { name: recent.name, langName: recent.langName, thumbUrl: recent.thumbUrl }
      }
    }
    await checkDownloadedTracks(programId, [])
    loading.value = false
    return
  }

  // Use fetch directly for all GraphQL queries inside onMounted.
  // useAsyncQuery wraps useAsyncData which can hang or return stale data
  // when called inside lifecycle hooks in Capacitor/static-generated apps.
  const GQL_URL = 'https://gql.globalrecordings.net/graphql?apiKey=428f309194064f82692a11e954cdb257'

  async function gqlFetch<T = any>(query: string, variables: Record<string, any>): Promise<T> {
    const res = await fetch(GQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    })
    const json = await res.json()
    return json.data
  }

  try {
    const progData = await gqlFetch<{ programs: any[] }>(
      'query GetProgram($ids: [ID]) { programs(ids: $ids) { id name langName progtime description thumbUrl openUrl progType progTypeId length year copyright countries } }',
      { ids: [programId] },
    )

    const program = progData?.programs?.[0]
    if (!program) {
      loading.value = false
      return
    }
    programData.value = program
    cacheProgram(program)

    const progSetId = getProgSetId(program.openUrl)
    if (progSetId) {
      const trackData = await gqlFetch<{ programTracks: any[] }>(
        'query GetTracks($progSetId: Int!) { programTracks(filter: { progSetId: { eq: $progSetId } }) { id name track audioUrl thumbUrl tracktime length scriptNo } }',
        { progSetId },
      )

      localTracks.value = [...(trackData?.programTracks || [])]
        .sort((a: any, b: any) => a.track - b.track)

      // If no audio tracks, check for video URL (video programs like V66238)
      if (localTracks.value.length === 0) {
        const setData = await gqlFetch<{ programSets: { id: string; videoUrl: string }[] }>(
          'query GetProgramSet($ids: [ID]) { programSets(ids: $ids) { id videoUrl } }',
          { ids: [String(progSetId)] },
        )
        const vUrl = setData?.programSets?.[0]?.videoUrl
        if (vUrl) {
          videoUrl.value = resolveVideoUrl(vUrl)
        }
      } else {
        cacheTracks(programId, localTracks.value)
        await checkDownloadedTracks(programId, localTracks.value.map(t => t.id))
        syncLibraryIfAllDownloaded()
      }
    }
  } catch (e) {
    console.error('Error loading program:', e)
    loadError.value = true
  } finally {
    loading.value = false
  }
})
</script>
