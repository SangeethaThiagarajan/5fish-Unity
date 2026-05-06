<template>
  <div class="mx-auto" style="max-width: 900px">
    <div class="d-flex align-center pa-2">
      <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="router.back()">
        {{ $t('back') }}
      </v-btn>
      <v-spacer />
      <div class="text-body-2 font-weight-medium">
        Script
        <span v-if="showIds && initialScriptNo" class="text-caption text-medium-emphasis ml-2">#{{ initialScriptNo }}</span>
      </div>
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
          <v-btn icon variant="text" size="small" :disabled="!hasPrev" @click="goTrack(currentIndex - 1)">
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
          <v-btn icon variant="text" size="small" :disabled="!hasNext" @click="goTrack(currentIndex + 1)">
            <v-icon>mdi-chevron-right</v-icon>
          </v-btn>
        </div>
      </div>

      <!-- Script text -->
      <div
        ref="scriptContainer"
        v-touch="{
          left: () => hasNext && goTrack(currentIndex + 1),
          right: () => hasPrev && goTrack(currentIndex - 1),
        }"
        class="px-4 pb-8 script-text"
      >
        <div v-if="scriptHeading" class="text-h6 mb-1">{{ scriptHeading }}</div>
        <div v-if="scriptBibleRef" class="text-caption text-medium-emphasis mb-3">{{ scriptBibleRef }}</div>
        <div v-if="scriptText" class="text-body-1" style="white-space: pre-wrap; line-height: 1.8">
          {{ scriptText }}
        </div>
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
const { showIds } = useSettings()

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
const tracks = ref<
  Array<{ id: string; name: string; track: number; scriptNo: string; langNo?: number | null; picNo?: number | null }>
>([])
const scriptCache = ref<Record<string, CachedScript>>({})
const currentIndex = ref(0)
const scriptContainer = ref<HTMLElement | null>(null)

// Module-scoped fallbacks: if the server endpoint hasn't yet deployed the new
// fields from graphql-server#147 (`programTrack.picNo`, `script.bestVer`) we
// fall back to the legacy resolution path. Once true for the session we don't
// retry the new query — see openspec/changes/track-script-viewer-via-bestver.
const legacyTrackQuery = ref(false)
const legacyScriptQuery = ref(false)
const isoCodeByLangNo = new Map<number, string | null>()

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

/**
 * Legacy fallback: extract picture number from a track name, e.g.
 * "Picture 5: Cain and Abel" → 5. Used only when `programTrack.picNo` isn't
 * yet available on the endpoint (graphql-server#147). See
 * openspec/changes/track-script-viewer-via-bestver.
 */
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
  // Prefer the authoritative track.picNo when present (graphql-server#147).
  // Legacy fallback: derive picture number from the track name when picNo
  // isn't on the endpoint.
  let pic: number | null | undefined = track.picNo
  if (pic == null && sharedScript.value) {
    pic = getPictureNumber(track.name)
  }
  if (pic != null) {
    const section = cached.sections.get(pic)
    if (section) return section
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
  return tracks.value.every((t) => t.scriptNo === first)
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

interface GqlResult<T> {
  data: T | null
  errors: Array<{ message: string }> | null
}

async function gqlFetchWithErrors<T = any>(query: string, variables: Record<string, any>): Promise<GqlResult<T>> {
  const res = await fetch(GQL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  const json = await res.json()
  return { data: json.data ?? null, errors: json.errors ?? null }
}

/**
 * Map a programTrack's `langNo` to its ISO language tag (e.g. 3090 → "sw").
 * Memoised across calls within a page load — `script.langTag` is keyed by
 * ISO, but the track only carries the GRN numeric id. Returns null if the
 * language can't be resolved (e.g. unknown id, no isoCode field on language).
 */
async function resolveIsoCode(langNo: number | null | undefined): Promise<string | null> {
  if (!langNo) return null
  if (isoCodeByLangNo.has(langNo)) return isoCodeByLangNo.get(langNo) ?? null
  try {
    const data = await gqlFetch<{ languages: Array<{ isoCode: string | null }> }>(
      'query GetLangIso($ids: [ID]) { languages(ids: $ids) { isoCode } }',
      { ids: [langNo] },
    )
    const iso = (data?.languages?.[0]?.isoCode || '').trim() || null
    isoCodeByLangNo.set(langNo, iso)
    return iso
  } catch {
    isoCodeByLangNo.set(langNo, null)
    return null
  }
}

function isUnknownFieldError(errors: Array<{ message: string }> | null, field: string): boolean {
  if (!errors) return false
  return errors.some((e) => /Cannot query field/i.test(e.message) && e.message.includes(`"${field}"`))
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
    fetchScript(t.scriptNo, t.langNo)
  }
}

/**
 * Legacy fallback (pre-graphql-server#147): split a full script blob into
 * sections keyed by picture number by locating "Picture N" markers. Used only
 * when `script.bestVer` isn't yet available on the endpoint or `scriptSections`
 * returns nothing. See openspec/changes/track-script-viewer-via-bestver.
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
    sections.set(
      matches[i].num,
      existing
        ? { ...existing, text: `${existing.text}\n\n${text}` }
        : { picNo: matches[i].num, name: '', bibleRef: '', text },
    )
  }
  return sections
}

/**
 * Build the per-picture cache entry from a list of `scriptSections` rows,
 * keyed by picNo. Same shape consumed by `currentSection`/`scriptText`.
 */
function buildCachedScript(
  rows: Array<{ picNo: number; name: string; bibleRef: string; text: string }>,
): CachedScript | null {
  const filtered = rows.filter((r) => r?.text)
  if (filtered.length === 0) return null
  const sections = new Map<number, ScriptSection>()
  for (const r of filtered) {
    const existing = sections.get(r.picNo)
    if (existing) {
      sections.set(r.picNo, { ...existing, text: `${existing.text}\n\n${r.text}` })
    } else {
      sections.set(r.picNo, { picNo: r.picNo, name: r.name || '', bibleRef: r.bibleRef || '', text: r.text })
    }
  }
  const combined = filtered.map((r) => r.text).join('\n\n')
  return { sections, combined }
}

/**
 * Primary path (graphql-server#147): use `script.bestVer` to collapse the
 * many-versions-per-(scriptNo, langTag) ambiguity to a single canonical
 * script per language, prefer the track's actual language, then fetch
 * `scriptSections` for the chosen scriptId.
 *
 * Returns true on success. Returns false (and flips `legacyScriptQuery`) if
 * the server rejects `bestVer` as an unknown field, so the caller can
 * fall back to the pre-#147 flow.
 */
async function fetchScriptViaBestVer(scriptNo: string, trackLangNo: number | null | undefined): Promise<boolean> {
  const result = await gqlFetchWithErrors<{ scripts: Array<{ id: string; langTag: string }> }>(
    'query GetBestScripts($scriptNo: String!) { scripts(filter: { scriptNo: { eq: $scriptNo }, bestVer: { eq: true } }) { id langTag bestVer } }',
    { scriptNo },
  )
  if (isUnknownFieldError(result.errors, 'bestVer')) {
    legacyScriptQuery.value = true
    return false
  }
  const candidates = result.data?.scripts || []
  if (candidates.length === 0) return true // nothing to render but no error — leave cache empty

  const trackIso = await resolveIsoCode(trackLangNo)
  const uiLang = (typeof navigator !== 'undefined' ? navigator.language : 'en').split('-')[0]
  const pick =
    (trackIso ? candidates.find((s) => s.langTag === trackIso) : undefined) ??
    candidates.find((s) => s.langTag === uiLang) ??
    candidates.find((s) => s.langTag === 'en') ??
    candidates[0]
  if (!pick?.id) return true

  const sectionsData = await gqlFetch<{
    scriptSections: Array<{ picNo: number; name: string; bibleRef: string; text: string }>
  }>(
    'query GetScriptSections($scriptId: ID!) { scriptSections(filter: { scriptId: { eq: $scriptId } }) { picNo name bibleRef text } }',
    { scriptId: pick.id },
  )
  const cached = buildCachedScript(sectionsData?.scriptSections || [])
  if (cached) scriptCache.value[scriptNo] = cached
  return true
}

/**
 * Legacy path (pre-graphql-server#147): pick a `script` row by `langTag`,
 * fetch its sections, fall back to regex-splitting the full `text` blob if
 * sections are empty. Used when `bestVer` is not yet on the endpoint.
 */
async function fetchScriptLegacy(scriptNo: string) {
  const uiLang = (typeof navigator !== 'undefined' ? navigator.language : 'en').split('-')[0]
  const scriptsData = await gqlFetch<{ scripts: Array<{ id: string; langTag: string; text: string }> }>(
    'query GetScriptsByNo($scriptNo: String!) { scripts(filter: { scriptNo: { eq: $scriptNo } }) { id langTag text } }',
    { scriptNo },
  )
  const scripts = scriptsData?.scripts || []
  if (scripts.length === 0) return
  const pick =
    scripts.find((s) => s.langTag === uiLang && s.text) ??
    scripts.find((s) => s.langTag === 'en' && s.text) ??
    scripts.find((s) => s.text) ??
    scripts[0]
  if (!pick?.id) return

  const sectionsData = await gqlFetch<{
    scriptSections: Array<{ picNo: number; name: string; bibleRef: string; text: string }>
  }>(
    'query GetScriptSections($scriptId: ID!) { scriptSections(filter: { scriptId: { eq: $scriptId } }) { picNo name bibleRef text } }',
    { scriptId: pick.id },
  )
  const rows = (sectionsData?.scriptSections || []).filter((r) => r?.text)
  if (rows.length > 0) {
    const cached = buildCachedScript(rows)
    if (cached) scriptCache.value[scriptNo] = cached
  } else if (pick.text) {
    // No structured sections — segment the full text blob client-side.
    scriptCache.value[scriptNo] = {
      sections: splitByPicture(pick.text),
      combined: pick.text,
    }
  }
}

async function fetchScript(scriptNo: string, trackLangNo?: number | null) {
  if (scriptCache.value[scriptNo]) return
  try {
    if (!legacyScriptQuery.value) {
      const ok = await fetchScriptViaBestVer(scriptNo, trackLangNo)
      if (ok) return
      // Otherwise legacyScriptQuery just got flipped; fall through.
    }
    await fetchScriptLegacy(scriptNo)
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

    // Fetch tracks with scriptNo + langNo + picNo. The picNo field comes from
    // graphql-server#147; if the server hasn't deployed it yet we re-issue the
    // query without it (legacyTrackQuery flag stays on for the session).
    let trackData: { programTracks: any[] } | null = null
    if (!legacyTrackQuery.value) {
      const result = await gqlFetchWithErrors<{ programTracks: any[] }>(
        'query GetTracks($progSetId: Int!) { programTracks(filter: { progSetId: { eq: $progSetId } }) { id name track scriptNo langNo picNo } }',
        { progSetId },
      )
      if (isUnknownFieldError(result.errors, 'picNo')) {
        legacyTrackQuery.value = true
      } else {
        trackData = result.data
      }
    }
    if (!trackData) {
      trackData = await gqlFetch<{ programTracks: any[] }>(
        'query GetTracks($progSetId: Int!) { programTracks(filter: { progSetId: { eq: $progSetId } }) { id name track scriptNo langNo } }',
        { progSetId },
      )
    }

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
    const firstTrack = allTracks[currentIndex.value]
    const firstScriptNo = firstTrack?.scriptNo
    if (firstScriptNo) {
      await fetchScript(firstScriptNo, firstTrack?.langNo)
    }

    // Prefetch unique script IDs (many tracks share the same script).
    // Use the first track we see for each scriptNo to determine the
    // preferred language for that script.
    const seen = new Set<string>()
    for (const t of allTracks) {
      if (!t.scriptNo || t.scriptNo === firstScriptNo || seen.has(t.scriptNo)) continue
      seen.add(t.scriptNo)
      fetchScript(t.scriptNo, t.langNo) // fire-and-forget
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
