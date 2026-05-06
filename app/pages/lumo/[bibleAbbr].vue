<template>
  <div class="mx-auto" style="max-width: 900px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" class="mb-2 ml-2 mt-2" @click="router.back()">
      {{ $t('back') }}
    </v-btn>

    <div class="px-4">
      <h1 class="text-h5">{{ bibleName }}</h1>
    </div>

    <!-- Video player (appears when a passage is selected) -->
    <div v-if="currentPassage" class="video-container">
      <video
        ref="videoEl"
        controls
        playsinline
        preload="metadata"
        class="video-player"
        :poster="currentPassage.thumbnail"
        @ended="onEnded"
        @error="onVideoError"
      />
      <div class="pa-3">
        <div class="text-subtitle-1 font-weight-medium">
          {{ currentPassage.bookName }} {{ currentPassage.chapterStart }}:{{ currentPassage.verseStart }}–{{
            currentPassage.verseEnd
          }}
        </div>
        <div class="text-caption text-medium-emphasis">
          {{ formatDuration(currentPassage.duration) }}
        </div>
      </div>
    </div>

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <v-alert v-else-if="error" type="error" variant="tonal" class="ma-4">
      {{ error }}
    </v-alert>

    <!-- Passages grouped by book -->
    <div v-else class="pa-4">
      <div v-for="book in groupedBooks" :key="book.bookId" class="mb-6">
        <div class="d-flex align-center mb-2">
          <v-icon icon="mdi-book-open-page-variant" size="20" class="mr-2 text-medium-emphasis" />
          <div class="text-subtitle-2 font-weight-medium text-medium-emphasis">
            {{ book.bookName }}
          </div>
          <v-chip size="x-small" variant="tonal" class="ml-2">{{ book.passages.length }}</v-chip>
        </div>

        <v-card
          v-for="passage in book.passages"
          :key="passage.path"
          class="mb-2"
          rounded="lg"
          :color="currentPath === passage.path ? 'primary' : undefined"
          :variant="currentPath === passage.path ? 'tonal' : 'elevated'"
          @click="playPassage(passage)"
        >
          <div class="d-flex align-center pa-3">
            <v-avatar size="56" rounded class="mr-3 flex-shrink-0">
              <img
                v-if="passage.thumbnail"
                :src="passage.thumbnail"
                style="width: 100%; height: 100%; object-fit: cover"
              />
              <v-icon v-else>mdi-film</v-icon>
            </v-avatar>
            <div class="flex-grow-1 overflow-hidden">
              <div class="text-body-2 font-weight-medium text-truncate">
                {{ passage.bookName }} {{ passage.chapterStart }}:{{ passage.verseStart }}–{{ passage.verseEnd }}
              </div>
              <div class="text-caption text-medium-emphasis">
                {{ formatDuration(passage.duration) }}
              </div>
            </div>
            <v-icon size="24" class="ml-2">{{
              currentPath === passage.path ? 'mdi-play-circle' : 'mdi-play-circle-outline'
            }}</v-icon>
          </div>
        </v-card>
      </div>

      <v-alert v-if="groupedBooks.length === 0" type="info" variant="tonal"> No passages available. </v-alert>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { LumoPassage } from '~/composables/useBible'

const route = useRoute()
const router = useRouter()
const bibleAbbr = route.params.bibleAbbr as string
const filesetId = (route.query.fileset as string) || ''
const bibleName = ref((route.query.name as string) || bibleAbbr)

const { getLumoPassages } = useBible()

const loading = ref(true)
const error = ref<string | null>(null)
const passages = ref<LumoPassage[]>([])
const currentPassage = ref<LumoPassage | null>(null)
const currentPath = ref<string | null>(null)

const videoEl = ref<HTMLVideoElement | null>(null)
let hlsInstance: any = null

const BOOK_ORDER = [
  'GEN',
  'EXO',
  'LEV',
  'NUM',
  'DEU',
  'JOS',
  'JDG',
  'RUT',
  '1SA',
  '2SA',
  '1KI',
  '2KI',
  '1CH',
  '2CH',
  'EZR',
  'NEH',
  'EST',
  'JOB',
  'PSA',
  'PRO',
  'ECC',
  'SNG',
  'ISA',
  'JER',
  'LAM',
  'EZK',
  'DAN',
  'HOS',
  'JOL',
  'AMO',
  'OBA',
  'JON',
  'MIC',
  'NAM',
  'HAB',
  'ZEP',
  'HAG',
  'ZEC',
  'MAL',
  'MAT',
  'MRK',
  'LUK',
  'JHN',
  'ACT',
  'ROM',
  '1CO',
  '2CO',
  'GAL',
  'EPH',
  'PHP',
  'COL',
  '1TH',
  '2TH',
  '1TI',
  '2TI',
  'TIT',
  'PHM',
  'HEB',
  'JAS',
  '1PE',
  '2PE',
  '1JN',
  '2JN',
  '3JN',
  'JUD',
  'REV',
]

const groupedBooks = computed(() => {
  const byBook = new Map<string, { bookId: string; bookName: string; passages: LumoPassage[] }>()
  for (const p of passages.value) {
    if (!byBook.has(p.bookId)) {
      byBook.set(p.bookId, { bookId: p.bookId, bookName: p.bookName, passages: [] })
    }
    byBook.get(p.bookId)!.passages.push(p)
  }
  // Sort passages within each book by chapter then verse
  for (const b of byBook.values()) {
    b.passages.sort((a, c) => a.chapterStart - c.chapterStart || a.verseStart - c.verseStart)
  }
  // Sort books by canonical order
  return Array.from(byBook.values()).sort((a, b) => {
    const ai = BOOK_ORDER.indexOf(a.bookId)
    const bi = BOOK_ORDER.indexOf(b.bookId)
    if (ai === -1 && bi === -1) return a.bookId.localeCompare(b.bookId)
    if (ai === -1) return 1
    if (bi === -1) return -1
    return ai - bi
  })
})

function formatDuration(seconds: number): string {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

async function playPassage(passage: LumoPassage) {
  currentPassage.value = passage
  currentPath.value = passage.path
  await nextTick()
  if (!videoEl.value) return

  if (hlsInstance) {
    hlsInstance.destroy()
    hlsInstance = null
  }

  const url = passage.path
  const isHls = url.includes('.m3u8')

  if (isHls) {
    if (videoEl.value.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.value.src = url
    } else {
      try {
        const Hls = (await import('hls.js')).default
        if (Hls.isSupported()) {
          hlsInstance = new Hls()
          hlsInstance.loadSource(url)
          hlsInstance.attachMedia(videoEl.value)
        } else {
          videoEl.value.src = url
        }
      } catch (e) {
        console.warn('HLS.js unavailable, falling back to native:', e)
        videoEl.value.src = url
      }
    }
  } else {
    videoEl.value.src = url
  }

  videoEl.value.play().catch(() => {
    // Autoplay blocked — user can tap the play button
  })

  // Scroll the video into view
  videoEl.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function onEnded() {
  // Auto-advance to next passage
  if (!currentPassage.value) return
  const flat = passages.value
  const idx = flat.findIndex((p) => p.path === currentPassage.value?.path)
  if (idx >= 0 && idx < flat.length - 1) {
    playPassage(flat[idx + 1])
  }
}

function onVideoError(e: Event) {
  console.warn('LUMO video error:', e)
  error.value = 'Video failed to load'
}

onMounted(async () => {
  if (!filesetId) {
    error.value = 'Missing fileset identifier'
    loading.value = false
    return
  }
  try {
    passages.value = await getLumoPassages(filesetId)
  } catch (e: any) {
    error.value = e?.message || 'Failed to load passages'
  } finally {
    loading.value = false
  }
})

onUnmounted(() => {
  if (hlsInstance) {
    hlsInstance.destroy()
    hlsInstance = null
  }
})
</script>

<style scoped>
.video-container {
  width: 100%;
  background: #000;
}
.video-player {
  width: 100%;
  max-height: 60vh;
  display: block;
  background: #000;
}
</style>
