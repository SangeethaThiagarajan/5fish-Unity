<template>
  <div class="mx-auto pa-4" style="max-width: 900px">
    <div class="d-flex align-center mb-2">
      <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="$router.back()">
        {{ $t('back') }}
      </v-btn>
      <v-spacer />
      <v-btn
        :icon="isPinned ? 'mdi-pin-off' : 'mdi-pin'"
        variant="text"
        :color="isPinned ? 'primary' : undefined"
        @click="togglePin"
      />
    </div>

    <h1 class="text-h5 mb-1">{{ languageTitle }}</h1>
    <div class="d-flex align-center flex-wrap mb-4" style="gap: 16px">
      <div v-if="languageSubtitle" class="text-subtitle-2 text-medium-emphasis">{{ languageSubtitle }}</div>
      <v-chip
        v-if="hasSample"
        size="small"
        :color="samplePlaying ? 'primary' : undefined"
        :prepend-icon="samplePlaying ? 'mdi-stop' : 'mdi-play'"
        @click.stop="toggleSample"
      >
        {{ samplePlaying ? 'Stop sample' : 'Play sample' }}
      </v-chip>
    </div>

    <!-- Download All Programs -->
    <v-btn
      v-if="programs.length > 0 && searched"
      :prepend-icon="allLangDownloaded ? 'mdi-check-circle' : 'mdi-download'"
      :color="allLangDownloaded ? 'success' : 'primary'"
      :loading="isDownloadingAllLang"
      variant="tonal"
      class="mb-4"
      block
      @click="onDownloadAllPrograms"
    >
      {{ allLangDownloaded ? 'All programs downloaded' : `Download all ${programs.length} programs` }}
    </v-btn>

    <!-- Download progress -->
    <v-card v-if="isDownloadingAllLang" class="mb-4 pa-3" variant="outlined" rounded="lg">
      <div class="text-body-2 font-weight-medium mb-1">
        Downloading program {{ dlCurrentProgram }} of {{ dlTotalPrograms }}
      </div>
      <div class="text-caption text-medium-emphasis mb-2">{{ dlCurrentProgramName }}</div>
      <v-progress-linear :model-value="dlOverallProgress" color="primary" rounded height="6" />
      <div class="text-caption text-medium-emphasis mt-1">{{ dlOverallProgress }}% overall</div>
    </v-card>

    <!-- Offline banner -->
    <v-alert v-if="isOffline && programs.length === 0 && searched" type="warning" variant="tonal" class="mb-4">
      You are offline. Connect to the internet to browse programs for this language.
    </v-alert>

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <!-- Grouped by program type (includes inline Jesus Film videos and Bible editions) -->
    <template v-if="groupedPrograms.length > 0">
      <div v-for="group in groupedPrograms" :key="group.type" class="mb-6">
        <div class="d-flex align-center mb-2">
          <v-icon :icon="group.icon" size="20" class="mr-2 text-medium-emphasis" />
          <div class="text-subtitle-2 font-weight-medium text-medium-emphasis">{{ group.label }}</div>
          <v-chip size="x-small" variant="tonal" class="ml-2">{{ group.programs.length }}</v-chip>
        </div>

        <v-card
          v-for="prog in group.programs"
          :key="prog.id"
          class="mb-2"
          rounded="lg"
          @click="navigateTo(prog.openUrl)"
        >
          <div class="d-flex align-center pa-3">
            <v-avatar size="48" rounded class="mr-3 flex-shrink-0">
              <img v-if="prog.thumbUrl" :src="prog.thumbUrl" style="width: 100%; height: 100%; object-fit: cover" />
              <v-icon v-else>{{ prog.icon }}</v-icon>
            </v-avatar>
            <div class="flex-grow-1 overflow-hidden">
              <div class="text-body-2 font-weight-medium text-truncate">{{ prog.title }}</div>
              <div v-if="prog.subtitle" class="text-caption text-medium-emphasis text-truncate">
                {{ prog.subtitle }}
              </div>
            </div>
            <v-icon size="20" class="ml-2 text-medium-emphasis">mdi-chevron-right</v-icon>
          </div>
        </v-card>
      </div>
    </template>

    <!-- Fallback flat list while enrichment loads -->
    <gap-list
      v-else-if="programs.length > 0"
      v-model:page="page"
      v-model:chips="chips"
      :list-items="programs"
      :item-props="itemProps"
      :sort-by="sortBy"
      :default-number-of-items-per-page="-1"
      :group-by="[]"
      :tooltips="false"
      :show-controls="false"
    />

    <v-alert v-else-if="!loading && searched && !isOffline" type="info" variant="tonal">
      {{ $t('no_results') }}
    </v-alert>
  </div>
</template>

<script setup lang="ts">
import type { ListItem, SortItem, ItemType } from '#imports'
import { toRaw } from 'vue'

const route = useRoute()
const languageId = route.params.languageId as string

const { loadState, loadIndexes, dataSourceLoadStates, workerFunctions, options } = useGapSearch()
const { resolve: resolveThumb } = useThumbUrl()
const { isOffline } = useOffline()
const {
  pinLanguage,
  unpinLanguage,
  isLanguagePinned,
  init: initLibrary,
  markProgramDownloaded,
  addProgramToLibrary,
} = useLibrary()
const {
  prefetchPrograms,
  getCached,
  cacheProgram,
  cacheTracks,
  getProgram: fetchProgram,
  getTracks: fetchTracks,
} = useProgramCache()
const { getBibles, getLumoBibles } = useBible()
const { getLanguageId: getArclightLangId, getVideos: getJesusFilmVideos } = useJesusFilm()
const {
  downloadAllTracks,
  queueNativeDownload,
  waitForDownloads,
  checkDownloadedTracks,
  saveDownloadInfo,
  getState: getDlState,
  downloadStates: dlStates,
  getCompletedDownloads,
  reconcileOnResume,
} = useTrackDownload()

const page = ref(1)
const chips = ref<ItemType[]>([])
const sortBy = ref<SortItem[]>([{ key: 'name', order: 'asc' }])
const searched = ref(false)
const loading = ref(true)
const programs = ref<ListItem[]>([])
const itemProps = ref({
  lines: 'two' as const,
  height: undefined,
  maxHeight: undefined,
  minHeight: undefined,
  width: undefined,
  maxWidth: undefined,
  minWidth: undefined,
  titleClass: 'text-wrap',
  subtitleClass: 'text-wrap',
  expand: false,
})

const languageTitle = ref(languageId)
const languageSubtitle = ref('')
const languageIsoCode = ref('')
const isPinned = ref(false)
const enriched = ref(false)
const hasSample = ref(false)
const samplePlaying = ref(false)

// Inline Bible editions, Jesus Film videos, and LUMO Gospel Films
const bibleEditions = ref<Array<{ abbr: string; name: string; language: string }>>([])
const jesusFilmVideos = ref<Array<{ id: string; title: string; thumbUrl: string; duration: number }>>([])
const lumoBibles = ref<Array<{ abbr: string; name: string; filesetId: string }>>([])
const arclightLangId = ref<number | null>(null)

const { playTrack, stopPlayback, currentTrack } = useNowPlaying()

// Download all programs state
const isDownloadingAllLang = ref(false)
const allLangDownloaded = ref(false)
const dlCurrentProgram = ref(0)
const dlTotalPrograms = ref(0)
const dlCurrentProgramName = ref('')
const dlOverallProgress = computed(() => {
  if (dlTotalPrograms.value === 0) return 0
  // Count completed programs + fractional progress on current
  const completedPrograms = dlCurrentProgram.value - 1
  return Math.round(((completedPrograms + 0) / dlTotalPrograms.value) * 100)
})

const AUDIO_BASE = 'https://fivefish.org'

function resolveAudioUrl(audioUrl: string): string {
  if (audioUrl.startsWith('http')) return audioUrl
  return gapUrl(audioUrl).value || `${AUDIO_BASE}/${audioUrl}`
}

function getProgSetId(openUrl: string): number | null {
  const match = openUrl?.match(/gp\/(\d+)/)
  return match ? Number(match[1]) : null
}

async function onDownloadAllPrograms() {
  if (isDownloadingAllLang.value || allLangDownloaded.value) return
  isDownloadingAllLang.value = true

  // Get all GRN audio program IDs (not Jesus Film / Bible entries)
  const grnPrograms = programs.value.filter((p) => p.type === 'program' || p.dataType === 'program')
  dlTotalPrograms.value = grnPrograms.length

  // Phase 1: Fetch metadata for all programs and queue ALL native downloads upfront.
  // This ensures the native download manager has the full queue before the app
  // might be backgrounded — all tracks continue downloading in the background.
  interface QueuedProgram {
    progId: string
    name: string
    langName: string
    thumbUrl?: string
    trackIds: string[]
  }
  const queued: QueuedProgram[] = []

  for (let i = 0; i < grnPrograms.length; i++) {
    const prog = grnPrograms[i]
    const progId = String(prog.id)
    dlCurrentProgram.value = i + 1
    dlCurrentProgramName.value = `Preparing ${String(prog.title || progId)}...`

    try {
      const program = getCached(progId) || (await fetchProgram(progId))
      if (!program) continue

      const progSetId = getProgSetId(program.openUrl || '')
      if (!progSetId) continue

      const tracks = program.tracks || (await fetchTracks(progId, progSetId))
      if (tracks.length === 0) continue

      const trackIds = tracks.map((t: any) => String(t.id))
      const name = program.name || String(prog.title || progId)
      const langName = program.langName || languageTitle.value

      // Save manifest before queueing
      await saveDownloadInfo(progId, { name, langName, langNo: languageId, thumbUrl: program.thumbUrl }, trackIds)

      // Queue all tracks with native downloader (fire-and-forget, no waiting)
      for (let ti = 0; ti < tracks.length; ti++) {
        const track = tracks[ti]
        const url = resolveAudioUrl(track.audioUrl)
        const trackLabel = track.name || `${name} — Track ${ti + 1}`
        await queueNativeDownload(progId, String(track.id), url, trackLabel)
      }

      queued.push({ progId, name, langName, thumbUrl: program.thumbUrl, trackIds })
    } catch (e) {
      console.error(`Failed to queue program ${progId}:`, e)
    }
  }

  // Phase 2: Wait for all queued downloads to complete.
  // The native downloader is working on ALL programs simultaneously.
  // We monitor progress and mark each program as downloaded when its tracks finish.
  dlCurrentProgramName.value = 'Downloading...'
  for (let i = 0; i < queued.length; i++) {
    const q = queued[i]
    dlCurrentProgram.value = i + 1
    dlCurrentProgramName.value = q.name

    await waitForDownloads(q.progId, q.trackIds)

    markProgramDownloaded(languageId, q.langName, {
      id: q.progId,
      name: q.name,
      langName: q.langName,
      thumbUrl: q.thumbUrl,
      downloaded: true,
    }).catch(() => {})
  }

  isDownloadingAllLang.value = false
  allLangDownloaded.value = true
}

/**
 * Check if all GRN programs for this language are already downloaded.
 * Called on page load and app resume to reflect background download completion.
 */
async function checkAllProgramsDownloaded() {
  if (allLangDownloaded.value || isDownloadingAllLang.value) return
  const grnPrograms = programs.value.filter((p) => p.type === 'program' || p.dataType === 'program')
  if (grnPrograms.length === 0) return

  const completed = await getCompletedDownloads()
  const completedIds = new Set(completed.map((c) => c.programId))
  const allDone = grnPrograms.every((p) => completedIds.has(String(p.id)))
  if (allDone) {
    allLangDownloaded.value = true
    // Also ensure they're marked in the library
    for (const entry of completed) {
      if (grnPrograms.some((p) => String(p.id) === entry.programId)) {
        markProgramDownloaded(languageId, entry.langName || languageTitle.value, {
          id: entry.programId,
          name: entry.name,
          langName: entry.langName,
          thumbUrl: entry.thumbUrl,
          downloaded: true,
        }).catch(() => {})
      }
    }
  }
}

const SAMPLE_BASE = 'https://media.globalrecordings.net/GOKit_MP3/sample-'

async function toggleSample() {
  if (samplePlaying.value) {
    await stopPlayback()
    samplePlaying.value = false
    return
  }
  const sampleUrl = `${SAMPLE_BASE}${languageId}.mp3`
  samplePlaying.value = true
  await playTrack(
    { id: `sample-${languageId}`, name: `${languageTitle.value} sample`, track: 1, audioUrl: sampleUrl },
    { id: languageId, name: languageTitle.value },
    [],
    (url) => url,
  )
}

// Clear samplePlaying if something else takes over playback
watch(currentTrack, (track) => {
  if (track?.id !== `sample-${languageId}`) {
    samplePlaying.value = false
  }
})

// Program type grouping config
const TYPE_ORDER = ['GRN Audio', 'Jesus Film', 'Gospel Films', 'Scripture / Bible', 'Other']

function classifyProgType(progType?: string): string {
  if (!progType) return 'GRN Audio'
  // Note: Jesus Film and Bible content are added inline from external APIs
  // (useJesusFilm / useBible), not from the GRN programs feed.
  // All GRN programs are classified as "GRN Audio".
  return 'GRN Audio'
}

function typeIcon(group: string): string {
  if (group === 'Jesus Film') return 'mdi-movie-open'
  if (group === 'Gospel Films') return 'mdi-film'
  if (group === 'Scripture / Bible') return 'mdi-book-open-variant'
  return 'mdi-volume-high'
}

const groupedPrograms = computed(() => {
  if (!searched.value) return []

  const groups: Record<string, Array<any>> = {}

  // Add GRN programs (only when enriched with progType data)
  if (enriched.value) {
    for (const prog of programs.value) {
      const cached = getCached(prog.id)
      const category = classifyProgType(cached?.progType)
      if (!groups[category]) groups[category] = []
      groups[category].push({ ...prog, progType: cached?.progType })
    }
  } else if (programs.value.length > 0) {
    // Before enrichment, show all as GRN Audio
    groups['GRN Audio'] = [...programs.value]
  }

  // Add Jesus Film videos inline
  if (jesusFilmVideos.value.length > 0) {
    if (!groups['Jesus Film']) groups['Jesus Film'] = []
    for (const video of jesusFilmVideos.value) {
      const mins = Math.round(video.duration / 60000)
      groups['Jesus Film'].push({
        id: `jf-${video.id}`,
        title: video.title,
        subtitle: mins > 0 ? `${mins} min` : '',
        thumbUrl: video.thumbUrl,
        icon: 'mdi-movie-open',
        openUrl: `/video/${video.id}?lang=${arclightLangId.value}&name=${encodeURIComponent(video.title)}`,
      })
    }
  }

  // Add Bible editions inline
  if (bibleEditions.value.length > 0) {
    if (!groups['Scripture / Bible']) groups['Scripture / Bible'] = []
    for (const bible of bibleEditions.value) {
      groups['Scripture / Bible'].push({
        id: `bible-${bible.abbr}`,
        title: bible.name,
        subtitle: bible.language,
        icon: 'mdi-book-open-variant',
        openUrl: `/bible/${bible.abbr}?name=${encodeURIComponent(bible.name)}`,
      })
    }
  }

  // Add LUMO / DBP video bibles as Gospel Films
  if (lumoBibles.value.length > 0) {
    if (!groups['Gospel Films']) groups['Gospel Films'] = []
    for (const lumo of lumoBibles.value) {
      groups['Gospel Films'].push({
        id: `lumo-${lumo.abbr}`,
        title: lumo.name,
        icon: 'mdi-film',
        openUrl: `/lumo/${lumo.abbr}?fileset=${encodeURIComponent(lumo.filesetId)}&name=${encodeURIComponent(lumo.name)}`,
      })
    }
  }

  return TYPE_ORDER.filter((t) => groups[t]?.length).map((t) => ({
    type: t,
    label: t,
    icon: typeIcon(t),
    programs: groups[t],
  }))
})

async function togglePin() {
  if (isPinned.value) {
    await unpinLanguage(languageId)
    isPinned.value = false
  } else {
    await pinLanguage(languageId, languageTitle.value)
    isPinned.value = true
  }
}

async function queryWorker(datasourceName: string, where: Record<string, any> = {}, term?: string) {
  const rawFunctions = toRaw(workerFunctions).value
  const fn = rawFunctions[datasourceName]
  if (!fn) return []

  const rawOptions = toRaw(options).value
  const searchParams = {
    term: term || undefined,
    limit: 1000,
    threshold: 0,
    where,
    boost: rawOptions.dataSources[datasourceName]?.boostProperties
      ? JSON.parse(JSON.stringify(rawOptions.dataSources[datasourceName].boostProperties))
      : undefined,
  }

  const result = await fn.searchIndex(datasourceName, searchParams)
  if (!result?.hits) return []

  return result.hits.map((hit: any) => ({
    ...hit.document,
    score: hit.score * (1 + (hit.document.rank || 0) / 10),
    id: hit.id,
    dataType: options.value.dataSources[datasourceName].dataType,
  }))
}

async function doSearch() {
  // Resolve language name + ISO code from search index
  const langResults = await queryWorker('languages', {}, languageId)
  const match = langResults.find((r: any) => r.id === languageId)
  if (match) {
    languageTitle.value = match.name || languageId
    if (match.vernacular && match.vernacular !== match.name) {
      languageSubtitle.value = match.vernacular
    }
    if (match.isoName && match.isoName !== match.name) {
      languageSubtitle.value = languageSubtitle.value ? `${languageSubtitle.value} · ${match.isoName}` : match.isoName
    }
    // Use ISO code from index immediately (avoids waiting for GraphQL)
    if (match.isoCode) languageIsoCode.value = match.isoCode
    if (match.sample) hasSample.value = true
  }

  // Filter programs by langNo
  const results = await queryWorker('programs', { langNo: { in: [Number(languageId)] } })
  programs.value = results.map((r: any) => ({
    id: r.id,
    type: 'program',
    title: r.name || r.id,
    subtitle: r.langName || r.progtime || '',
    description: r.description,
    icon: r.icon || 'mdi-music-note',
    thumbUrl: resolveThumb(r.thumbUrl),
    openUrl: `/program/${r.id}`,
    dataType: 'program',
    rank: r.rank,
  }))

  searched.value = true

  // Check if all programs are already downloaded (e.g. from a previous session)
  checkAllProgramsDownloaded()

  // Fetch GraphQL data (including progType) for grouping + language ISO code
  const programIds = results.map((r: any) => r.id)
  const [, langData] = await Promise.all([
    programIds.length > 0 ? prefetchPrograms(programIds).catch(() => {}) : Promise.resolve(),
    useAsyncQuery(
      gql`
        query GetLangIso($ids: [ID]) {
          languages(ids: $ids) {
            id
            isoCode
            sample
          }
        }
      `,
      { ids: [languageId] },
    ).catch(() => ({ data: ref(null) })),
  ])
  const lang = langData?.data?.value?.languages?.[0]
  if (lang?.isoCode) languageIsoCode.value = lang.isoCode
  if (lang?.sample) hasSample.value = true
  if (programIds.length > 0) enriched.value = true

  // Fetch Bible editions and Jesus Film videos in parallel (needs ISO code).
  // Keep loading=true until these complete, so "No results" is only shown
  // once we know there really is no content of any type.
  const iso = languageIsoCode.value
  if (iso) {
    await Promise.allSettled([
      getBibles(iso).then((bibles) => {
        bibleEditions.value = bibles
      }),
      getLumoBibles(iso).then((lumo) => {
        lumoBibles.value = lumo
      }),
      getArclightLangId(iso).then(async (aLangId) => {
        arclightLangId.value = aLangId
        const videos = await getJesusFilmVideos(aLangId)
        jesusFilmVideos.value = videos.map((v) => ({
          id: v.mediaComponentId,
          title: v.title,
          thumbUrl: v.imageUrls?.thumbnail || '',
          duration: v.lengthInMilliseconds,
        }))
      }),
    ])
  }
  loading.value = false
}

watch(
  () => dataSourceLoadStates.value,
  async (states) => {
    if (states.languages === 'loaded' && states.programs === 'loaded' && !searched.value) {
      await doSearch()
    }
  },
  { deep: true },
)

let resumeListener: { remove: () => void } | null = null

onMounted(async () => {
  await initLibrary()
  isPinned.value = isLanguagePinned(languageId)

  if (loadState.value === 'unloaded') {
    await loadIndexes()
  } else if (dataSourceLoadStates.value.languages === 'loaded' && dataSourceLoadStates.value.programs === 'loaded') {
    await doSearch()
  }

  // Listen for app resume to reconcile downloads that completed in the background
  try {
    const { App } = await import('@capacitor/app')
    resumeListener = await App.addListener('appStateChange', async (state: { isActive: boolean }) => {
      if (state.isActive && searched.value) {
        await reconcileOnResume()
        await checkAllProgramsDownloaded()
      }
    })
  } catch {
    // Not in Capacitor context (web)
  }
})

onUnmounted(() => {
  resumeListener?.remove()
})
</script>
