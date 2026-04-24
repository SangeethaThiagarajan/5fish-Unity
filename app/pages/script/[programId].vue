<template>
  <div class="mx-auto" style="max-width: 900px">
    <div class="d-flex align-center pa-2">
      <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="router.back()">
        {{ $t('back') }}
      </v-btn>
      <v-spacer />
      <div class="text-body-2 font-weight-medium">Script</div>
    </div>

    <template v-if="loading">
      <v-progress-linear indeterminate color="primary" />
    </template>

    <template v-else-if="error">
      <v-alert type="error" variant="tonal" class="ma-4">{{ error }}</v-alert>
    </template>

    <template v-else>
      <!-- Track selector -->
      <div class="px-4 pb-2">
        <div class="d-flex align-center ga-2">
          <v-btn
            icon
            variant="text"
            size="small"
            :disabled="!hasPrev"
            @click="goTrack(currentIndex - 1)"
          >
            <v-icon>mdi-chevron-left</v-icon>
          </v-btn>
          <v-select
            v-model="currentIndex"
            :items="trackItems"
            item-title="title"
            item-value="index"
            density="compact"
            variant="outlined"
            hide-details
            class="flex-grow-1"
            @update:model-value="goTrack"
          />
          <v-btn
            icon
            variant="text"
            size="small"
            :disabled="!hasNext"
            @click="goTrack(currentIndex + 1)"
          >
            <v-icon>mdi-chevron-right</v-icon>
          </v-btn>
        </div>
      </div>

      <!-- Script text -->
      <div
        ref="scriptContainer"
        class="px-4 pb-8 script-text"
        v-touch="{
          left: () => hasNext && goTrack(currentIndex + 1),
          right: () => hasPrev && goTrack(currentIndex - 1),
        }"
      >
        <div v-if="scriptHeading" class="text-h6 mb-1">{{ scriptHeading }}</div>
        <div v-if="scriptBibleRef" class="text-caption text-medium-emphasis mb-3">{{ scriptBibleRef }}</div>
        <div v-if="scriptText" class="text-body-1" style="white-space: pre-wrap; line-height: 1.8">{{ scriptText }}</div>
        <div v-else class="text-body-2 text-medium-emphasis text-center pa-8">
          No script text available for this track.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const programId = route.params.programId as string
const initialTrack = Number(route.query.track) || 1
const initialScriptNo = (route.query.scriptNo as string) || ''

const GQL_URL = 'https://gql.globalrecordings.net/graphql?apiKey=428f309194064f82692a11e954cdb257'

interface ScriptSection {
  picNo: number
  name: string
  bibleRef: string
  text: string
}

interface CachedScript {
  sections: Map<number, ScriptSection>
  combined: string // fallback: all section texts joined
}

const loading = ref(true)
const error = ref('')
const tracks = ref<Array<{ id: string; name: string; track: number; scriptNo: string }>>([])
const scriptCache = ref<Record<string, CachedScript>>({})
const currentIndex = ref(0)
const scriptContainer = ref<HTMLElement | null>(null)

interface TrackItem {
  title: string
  index: number
}

const trackItems = computed<TrackItem[]>(() =>
  tracks.value.map((t, i) => ({
    title: `${t.track}. ${t.name}`,
    index: i,
  })),
)

const currentTrack = computed(() => tracks.value[currentIndex.value])

/** Extract picture number from a track name, e.g. "Picture 5: Cain and Abel" → 5 */
function getPictureNumber(trackName: string): number | null {
  const m = trackName?.match(/[Pp]icture\s*(\d+)/)
  return m ? Number(m[1]) : null
}

const currentSection = computed<ScriptSection | null>(() => {
  const track = currentTrack.value
  const no = track?.scriptNo
  if (!no) return null
  const cached = scriptCache.value[no]
  if (!cached) return null
  // Tracks that share a scriptNo are each one picture — look up by picNo
  if (sharedScript.value) {
    const pic = getPictureNumber(track.name)
    if (pic !== null) {
      const section = cached.sections.get(pic)
      if (section) return section
    }
  }
  return null
})

const scriptText = computed(() => {
  const track = currentTrack.value
  const no = track?.scriptNo
  if (!no) return ''
  const cached = scriptCache.value[no]
  if (!cached) return ''
  return currentSection.value?.text ?? cached.combined
})

const scriptHeading = computed(() => currentSection.value?.name || '')
const scriptBibleRef = computed(() => currentSection.value?.bibleRef || '')

const hasPrev = computed(() => currentIndex.value > 0)
const hasNext = computed(() => currentIndex.value < tracks.value.length - 1)
const sharedScript = computed(() => {
  if (tracks.value.length <= 1) return false
  const first = tracks.value[0]?.scriptNo
  if (!first) return false
  return tracks.value.every(t => t.scriptNo === first)
})

async function gqlFetch<T = any>(query: string, variables: Record<string, any>): Promise<T> {
  const res = await fetch(GQL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  const json = await res.json()
  return json.data
}

function goTrack(index: number) {
  if (index < 0 || index >= tracks.value.length) return
  currentIndex.value = index
  // Scroll to top when changing tracks
  scriptContainer.value?.scrollTo?.({ top: 0 })
  window.scrollTo({ top: 0, behavior: 'smooth' })
  // Fetch script if not cached
  const t = tracks.value[index]
  if (t?.scriptNo && !scriptCache.value[t.scriptNo]) {
    fetchScript(t.scriptNo)
  }
}

/**
 * Fallback: split a full script blob into sections keyed by picture number
 * by locating "Picture N" markers. Used only when scriptSections returns nothing.
 */
function splitByPicture(fullText: string): Map<number, ScriptSection> {
  const sections = new Map<number, ScriptSection>()
  const regex = /[Pp]icture\s*(\d+)\b/g
  const matches: { num: number; start: number }[] = []
  let m: RegExpExecArray | null
  while ((m = regex.exec(fullText)) !== null) {
    matches.push({ num: Number(m[1]), start: m.index })
  }
  if (matches.length < 2) return sections
  for (let i = 0; i < matches.length; i++) {
    const end = i + 1 < matches.length ? matches[i + 1].start : fullText.length
    const text = fullText.slice(matches[i].start, end).trim()
    const existing = sections.get(matches[i].num)
    sections.set(matches[i].num, existing
      ? { ...existing, text: `${existing.text}\n\n${text}` }
      : { picNo: matches[i].num, name: '', bibleRef: '', text })
  }
  return sections
}

async function fetchScript(scriptNo: string) {
  if (scriptCache.value[scriptNo]) return
  try {
    // `scriptNo` is the program-level script identifier (shared across languages).
    // Pick the user's preferred language (falling back to English) and fetch both
    // the full text (for fallback) and the structured sections in one round trip.
    const uiLang = (typeof navigator !== 'undefined' ? navigator.language : 'en').split('-')[0]
    const scriptsData = await gqlFetch<{ scripts: { id: string; langTag: string; text: string }[] }>(
      'query GetScriptsByNo($scriptNo: String!) { scripts(filter: { scriptNo: { eq: $scriptNo } }) { id langTag text } }',
      { scriptNo },
    )
    const scripts = scriptsData?.scripts || []
    if (scripts.length === 0) return
    const pick =
      scripts.find(s => s.langTag === uiLang && s.text)
      ?? scripts.find(s => s.langTag === 'en' && s.text)
      ?? scripts.find(s => s.text)
      ?? scripts[0]
    if (!pick?.id) return

    const sectionsData = await gqlFetch<{
      scriptSections: Array<{ picNo: number; name: string; bibleRef: string; text: string }>
    }>(
      'query GetScriptSections($scriptId: ID!) { scriptSections(filter: { scriptId: { eq: $scriptId } }) { picNo name bibleRef text } }',
      { scriptId: pick.id },
    )
    const rows = (sectionsData?.scriptSections || []).filter(r => r?.text)

    let sections: Map<number, ScriptSection>
    let combined: string
    if (rows.length > 0) {
      // Structured path: server-provided per-picture sections with headings/bibleRef
      sections = new Map()
      for (const r of rows) {
        const existing = sections.get(r.picNo)
        if (existing) {
          sections.set(r.picNo, { ...existing, text: `${existing.text}\n\n${r.text}` })
        } else {
          sections.set(r.picNo, { picNo: r.picNo, name: r.name || '', bibleRef: r.bibleRef || '', text: r.text })
        }
      }
      combined = rows.map(r => r.text).join('\n\n')
    } else if (pick.text) {
      // Fallback path: scriptSections is empty for this script, so use the full
      // `scripts.text` blob and try to segment client-side by "Picture N" markers.
      sections = splitByPicture(pick.text)
      combined = pick.text
    } else {
      return
    }
    scriptCache.value[scriptNo] = { sections, combined }
  } catch (e) {
    console.warn('Failed to fetch script:', e)
  }
}

function getProgSetId(openUrl: string): number | null {
  const match = openUrl?.match(/gp\/(\d+)/)
  return match ? Number(match[1]) : null
}

onMounted(async () => {
  try {
    // Fetch program to get progSetId
    const progData = await gqlFetch<{ programs: any[] }>(
      'query GetProgram($ids: [ID]) { programs(ids: $ids) { id name openUrl } }',
      { ids: [programId] },
    )
    const program = progData?.programs?.[0]
    if (!program) {
      error.value = 'Program not found'
      loading.value = false
      return
    }

    const progSetId = getProgSetId(program.openUrl)
    if (!progSetId) {
      error.value = 'No tracks available'
      loading.value = false
      return
    }

    // Fetch tracks with scriptNo
    const trackData = await gqlFetch<{ programTracks: any[] }>(
      'query GetTracks($progSetId: Int!) { programTracks(filter: { progSetId: { eq: $progSetId } }) { id name track scriptNo } }',
      { progSetId },
    )

    const allTracks = [...(trackData?.programTracks || [])]
      .filter((t: any) => t.scriptNo)
      .sort((a: any, b: any) => a.track - b.track)

    if (allTracks.length === 0) {
      error.value = 'No scripts available for this program'
      loading.value = false
      return
    }

    tracks.value = allTracks

    // Set initial track index
    const targetIdx = allTracks.findIndex((t: any) => t.track === initialTrack)
    currentIndex.value = targetIdx >= 0 ? targetIdx : 0

    // Fetch initial script
    const firstScriptNo = allTracks[currentIndex.value]?.scriptNo
    if (firstScriptNo) {
      await fetchScript(firstScriptNo)
    }

    // Prefetch unique script IDs (many tracks share the same script)
    const uniqueScriptNos = [...new Set(allTracks.map((t: any) => t.scriptNo))]
    for (const no of uniqueScriptNos) {
      if (no !== firstScriptNo) {
        fetchScript(no) // fire-and-forget
      }
    }
  } catch (e: any) {
    error.value = e.message || 'Failed to load script'
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.script-text {
  min-height: 50vh;
}
</style>
