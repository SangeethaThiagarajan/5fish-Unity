<template>
  <div style="overflow-x: clip">
    <!-- Search Bar -->
    <div class="pa-4 pb-0">
      <v-text-field
        v-model="searchText"
        prepend-inner-icon="mdi-magnify"
        :placeholder="$t('search')"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        rounded="lg"
        @keyup.enter="doSearch"
        @click:clear="searchText = ''"
      />
    </div>

    <!-- Search Filter Chips -->
    <div v-if="searchText && allResults.length > 0" class="px-4 pt-3 d-flex ga-2">
      <v-chip
        :variant="activeFilter === 'all' ? 'flat' : 'outlined'"
        :color="activeFilter === 'all' ? 'primary' : undefined"
        size="small"
        @click="activeFilter = 'all'"
      >
        All ({{ allResults.length }})
      </v-chip>
      <v-chip
        v-if="resultCounts.language > 0"
        :variant="activeFilter === 'language' ? 'flat' : 'outlined'"
        :color="activeFilter === 'language' ? 'primary' : undefined"
        size="small"
        @click="activeFilter = 'language'"
      >
        Languages ({{ resultCounts.language }})
      </v-chip>
      <v-chip
        v-if="resultCounts.location > 0"
        :variant="activeFilter === 'location' ? 'flat' : 'outlined'"
        :color="activeFilter === 'location' ? 'primary' : undefined"
        size="small"
        @click="activeFilter = 'location'"
      >
        Countries ({{ resultCounts.location }})
      </v-chip>
      <v-chip
        v-if="resultCounts.program > 0"
        :variant="activeFilter === 'program' ? 'flat' : 'outlined'"
        :color="activeFilter === 'program' ? 'primary' : undefined"
        size="small"
        @click="activeFilter = 'program'"
      >
        Programs ({{ resultCounts.program }})
      </v-chip>
    </div>

    <!-- Search Results -->
    <div v-if="filteredResults.length > 0" class="px-4 pt-4">
      <v-virtual-scroll
        :items="filteredResults"
        :item-height="80"
        :height="virtualScrollHeight"
      >
        <template #default="{ item: result }">
          <v-card
            :key="result.id + result.dataType"
            class="mb-2"
            rounded="lg"
            @click="navigateTo(result.openUrl)"
          >
            <div class="d-flex align-center pa-3">
              <v-avatar size="40" rounded class="mr-3 flex-shrink-0">
                <v-icon v-if="result.dataType === 'language'">mdi-translate</v-icon>
                <v-icon v-else-if="result.dataType === 'location'">mdi-map-marker</v-icon>
                <v-icon v-else>mdi-music-note</v-icon>
              </v-avatar>
              <div class="flex-grow-1 overflow-hidden">
                <div class="text-body-2 font-weight-medium text-truncate">{{ result.title }}</div>
                <div v-if="result.subtitle" class="text-caption text-medium-emphasis text-truncate">{{ result.subtitle }}</div>
              </div>
              <v-btn
                v-if="result.dataType === 'language' && result.sample"
                :icon="playingSampleId === result.id ? 'mdi-stop' : 'mdi-play'"
                size="x-small"
                variant="tonal"
                :color="playingSampleId === result.id ? 'primary' : undefined"
                class="ml-2"
                @click.stop="toggleSample(result)"
              />
              <v-chip v-else-if="result.dataType" size="x-small" variant="tonal" class="ml-2">
                {{ result.dataType }}
              </v-chip>
            </div>
          </v-card>
        </template>
      </v-virtual-scroll>
    </div>

    <!-- Non-search content -->
    <template v-if="!searchText">
      <!-- Locale-aware Language Chips -->
      <div v-if="nearbyLanguages.length > 0" class="pa-4 pb-0">
        <div class="text-subtitle-2 text-medium-emphasis mb-1">{{ nearbyHeading }}</div>
        <div class="d-flex flex-wrap ga-2 mt-2">
          <v-chip
            v-for="lang in nearbyLanguages"
            :key="lang.id"
            variant="outlined"
            @click="navigateTo(`/language/${lang.id}`)"
          >
            {{ lang.name }}
          </v-chip>
        </div>
      </div>

      <!-- Recently Played -->
      <div v-if="recentlyPlayed.length > 0" class="pa-4 pb-0">
        <div class="text-subtitle-2 text-medium-emphasis mb-2">Recently Played</div>
        <div class="d-flex ga-2 overflow-x-auto pb-2" style="scrollbar-width: none">
          <v-card
            v-for="program in recentlyPlayed.slice(0, 6)"
            :key="program.id"
            rounded="lg"
            width="140"
            class="flex-shrink-0"
            @click="navigateTo(`/program/${program.id}`)"
          >
            <img
              v-if="program.thumbUrl"
              :src="resolveThumbUrl(program.thumbUrl)"
              width="140"
              height="93"
              style="object-fit: cover"
              @error="($event.target as HTMLImageElement).style.display = 'none'"
            />
            <div v-else class="d-flex align-center justify-center" style="height: 93px">
              <v-icon size="32">mdi-music-note</v-icon>
            </div>
            <div class="pa-2">
              <div class="text-caption font-weight-medium text-truncate">{{ program.name }}</div>
              <div class="text-caption text-medium-emphasis text-truncate">{{ program.langName }}</div>
            </div>
          </v-card>
        </div>
      </div>

      <!-- Regions -->
      <Regions />
    </template>
  </div>
</template>

<script setup lang="ts">
import { toRaw } from 'vue'

const { workerFunctions, options, dataSourceLoadStates } = useGapSearch()
const { recentlyPlayed, init: initLibrary } = useLibrary()
const { playTrack, stopPlayback, currentTrack } = useNowPlaying()

const SAMPLE_BASE = 'https://media.globalrecordings.net/GOKit_MP3/sample-'
const playingSampleId = ref<string | null>(null)

async function toggleSample(result: any) {
  if (playingSampleId.value === result.id) {
    await stopPlayback()
    playingSampleId.value = null
    return
  }
  playingSampleId.value = result.id
  await playTrack(
    { id: `sample-${result.id}`, name: `${result.title} sample`, track: 1, audioUrl: `${SAMPLE_BASE}${result.id}.mp3` },
    { id: result.id, name: result.title },
    [],
    (url) => url,
  )
}

watch(currentTrack, (track) => {
  if (!track?.id.startsWith('sample-')) playingSampleId.value = null
})

function resolveThumbUrl(url: string): string {
  if (url.startsWith('http')) return url
  return gapUrl(url).value || url
}

const searchText = ref('')
const allResults = ref<any[]>([])
const activeFilter = ref<'all' | 'language' | 'location' | 'program'>('all')

// Height for v-virtual-scroll — viewport minus search bar (~70px), chips (~50px), bottom nav (~70px)
const viewportHeight = ref(800)
const virtualScrollHeight = computed(() => Math.max(300, viewportHeight.value - 190))
function updateViewportHeight() {
  if (typeof window !== 'undefined') viewportHeight.value = window.innerHeight
}
onMounted(() => {
  updateViewportHeight()
  window.addEventListener('resize', updateViewportHeight)
})
onUnmounted(() => {
  if (typeof window !== 'undefined') window.removeEventListener('resize', updateViewportHeight)
})

// Nearby languages based on device locale
const nearbyLanguages = ref<Array<{ id: string; name: string }>>([])
const nearbyHeading = ref('Pick your language')

const resultCounts = computed(() => {
  const counts = { language: 0, location: 0, program: 0 }
  for (const r of allResults.value) {
    if (r.dataType in counts) counts[r.dataType as keyof typeof counts]++
  }
  return counts
})

const filteredResults = computed(() => {
  if (activeFilter.value === 'all') return allResults.value
  return allResults.value.filter(r => r.dataType === activeFilter.value)
})

async function queryWorker(datasourceName: string, where: Record<string, any> = {}, term?: string) {
  const rawFunctions = toRaw(workerFunctions).value
  const fn = rawFunctions?.[datasourceName]
  if (!fn) return []

  const rawOptions = toRaw(options).value
  const searchParams = {
    term: term || undefined,
    limit: 1000,
    threshold: 1,
    where,
    boost: rawOptions.dataSources[datasourceName]?.boostProperties
      ? JSON.parse(JSON.stringify(rawOptions.dataSources[datasourceName].boostProperties))
      : undefined,
  }

  const result = await fn.searchIndex(datasourceName, searchParams)
  console.log(`[search] ${datasourceName}: term="${term}" params=`, JSON.stringify(searchParams), 'count:', result?.count, 'hits:', result?.hits?.length)
  if (!result?.hits) return []

  return result.hits.map((hit: any) => ({
    ...hit.document,
    score: hit.score * (1 + (hit.document.rank || 0) / 10),
    id: hit.id,
    dataType: rawOptions.dataSources[datasourceName].dataType,
  }))
}

async function doSearch() {
  const term = searchText.value?.trim()
  if (!term) {
    allResults.value = []
    activeFilter.value = 'all'
    return
  }

  const [languages, locations, programs] = await Promise.all([
    queryWorker('languages', {}, term),
    queryWorker('locations', {}, term),
    queryWorker('programs', {}, term),
  ])

  allResults.value = [
    ...languages.map((r: any) => ({
      ...r,
      title: r.name || r.id,
      subtitle: r.vernacular || r.isoName || '',
      openUrl: `/language/${r.id}`,
    })),
    ...locations.map((r: any) => ({
      ...r,
      title: r.title || r.id,
      openUrl: `/location/${r.id}`,
    })),
    ...programs.map((r: any) => ({
      ...r,
      title: r.name || r.id,
      subtitle: r.langName || '',
      openUrl: `/program/${r.id}`,
    })),
  ].sort((a, b) => (b.score || 0) - (a.score || 0))
}

watch(searchText, () => {
  if (!searchText.value?.trim()) {
    allResults.value = []
    activeFilter.value = 'all'
  } else {
    doSearch()
  }
})

/**
 * Detect device locale and suggest languages spoken in that country.
 * Uses the Intl API to get the user's region, then queries the locations
 * index to find the country name, and the languages index filtered by that country.
 */
async function loadNearbyLanguages() {
  try {
    // Get user's region from Intl (e.g., "US", "AU", "NG")
    const locale = navigator.language || 'en-US'
    const regionCode = new Intl.Locale(locale).region
    if (!regionCode) return

    // Resolve country name from locations index
    const locations = await queryWorker('locations', {}, regionCode)
    const country = locations.find((l: any) => {
      const title = (l.title || '').toLowerCase()
      // Match common country names for the region code
      return l.id && title.length > 2
    })

    const countryName = country?.title
    if (!countryName) return

    nearbyHeading.value = `Languages in ${countryName}`

    // Get languages for this country
    const langs = await queryWorker('languages', { countries: { containsAny: [countryName] } })
    nearbyLanguages.value = langs
      .slice(0, 12)
      .sort((a: any, b: any) => (b.rank || 0) - (a.rank || 0))
      .map((l: any) => ({ id: l.id, name: l.name || l.id }))
  } catch {
    // Silent fail — locale detection is best-effort
  }
}

// Load nearby languages once search indexes are ready
watch(
  () => dataSourceLoadStates.value,
  (states) => {
    if (states.languages === 'loaded' && states.locations === 'loaded' && nearbyLanguages.value.length === 0) {
      loadNearbyLanguages()
    }
  },
  { deep: true },
)

onMounted(async () => {
  await initLibrary()
  // If indexes already loaded, try loading nearby languages
  if (dataSourceLoadStates.value.languages === 'loaded' && dataSourceLoadStates.value.locations === 'loaded') {
    loadNearbyLanguages()
  }
})
</script>
